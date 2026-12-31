import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { MAX_RETURN_EXCHANGE_DAYS } from '@/lib/database/secret';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';

const createSchema = z.object({
  order_id: z.string().uuid('Please select an order.'),
  reason: z.string().trim().min(2, 'Reason is required.').max(1000),
  payment_method: z.enum(['original', 'cash', 'bank_transfer', 'mobile_banking', 'store_credit']).default('cash'),
  restock_items: z.boolean().default(true),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  items: z.array(z.object({
    order_item_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive(),
    item_condition: z.enum(['unopened', 'opened', 'damaged', 'defective']).default('unopened'),
    exchange_variant_id: z.string().uuid('Please select a replacement variant.'),
    exchange_quantity: z.coerce.number().int().positive('Replacement quantity must be at least 1.'),
    reason: z.string().trim().max(500).optional().or(z.literal('')),
  })).min(1, 'Select at least one item to exchange.'),
});

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function mapPaymentMethod(method) {
  if (method === 'bank_transfer') return 'bank_transfer';
  if (method === 'mobile_banking') return 'mobile_banking';
  if (method === 'store_credit') return 'store_credit';
  return 'cash';
}

function getDaysElapsed(order) {
  const refDate = order.completed_at || order.delivered_at || order.placed_at;
  if (!refDate) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(refDate).getTime()) / (1000 * 60 * 60 * 24)));
}

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('returns.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const orderLookup = (searchParams.get('order_number') || '').trim();
    const q = (searchParams.get('q') || '').trim();
    const maxDays = Math.max(1, Number(MAX_RETURN_EXCHANGE_DAYS || 7));

    if (orderLookup) {
      const oRes = await query(
        `SELECT o.id, o.order_number, o.channel, o.branch_id, b.name AS branch_name,
                o.customer_name_snapshot, o.customer_phone_snapshot,
                o.total_amount, o.paid_amount, o.payment_status, o.payment_method,
                os.code AS status_code, os.name AS status_name,
                o.placed_at, o.delivered_at, o.completed_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE LOWER(o.order_number) = LOWER($1) AND o.branch_id = $2 AND o.deleted_at IS NULL
         LIMIT 1`,
        [orderLookup, branchId]
      );
      const order = oRes.rows[0];
      if (!order) {
        return NextResponse.json({ ok: false, error: `Order "${orderLookup}" not found in your branch.` }, { status: 404 });
      }

      const [itemsRes, variantsRes] = await Promise.all([
        query(
          `SELECT oi.id, oi.product_id, oi.variant_id, oi.quantity, oi.unit_price, oi.discount_amount, oi.line_total,
                  p.name AS product_name, pv.name AS variant_name, pv.barcode,
                  COALESCE((
                    SELECT SUM(ori.quantity)::int
                    FROM order_return_items ori
                    INNER JOIN order_returns r ON r.id = ori.order_return_id
                    WHERE ori.order_item_id = oi.id
                      AND r.deleted_at IS NULL
                      AND r.status NOT IN ('rejected', 'cancelled')
                  ), 0) AS already_returned
           FROM order_items oi
           LEFT JOIN products p ON p.id = oi.product_id
           LEFT JOIN product_variants pv ON pv.id = oi.variant_id
           WHERE oi.order_id = $1
           ORDER BY oi.created_at ASC`,
          [order.id]
        ),
        query(
          `SELECT pv.id AS variant_id, p.name AS product_name, pv.name AS variant_name, pv.barcode,
                  pv.selling_price, pv.discount, pv.discount_type,
                  GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
                  COALESCE((SELECT SUM(s.quantity - s.reserved_quantity)::int FROM product_variant_stocks s WHERE s.variant_id = pv.id AND s.branch_id = $1), 0) AS available_stock
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.deleted_at IS NULL AND pv.is_active = TRUE AND p.deleted_at IS NULL
           ORDER BY p.name ASC`,
          [branchId]
        ),
      ]);

      const daysElapsed = getDaysElapsed(order);
      const items = itemsRes.rows.map((it) => {
        const exchangeable = Math.max(0, Number(it.quantity) - Number(it.already_returned || 0));
        const unitNet = Number(it.quantity) > 0 ? Number((Number(it.line_total) / Number(it.quantity)).toFixed(2)) : 0;
        return { ...it, returnable_quantity: exchangeable, unit_net_price: unitNet };
      });

      return NextResponse.json({
        ok: true,
        order: {
          ...order,
          days_elapsed: daysElapsed,
          max_exchange_days: maxDays,
          within_window: daysElapsed <= maxDays,
          items,
        },
        variants: variantsRes.rows,
      });
    }

    const clauses = [`r.deleted_at IS NULL`, `r.request_type = 'exchange'`, 'r.branch_id = $1'];
    const params = [branchId];
    if (q) {
      params.push(`%${q}%`);
      const i = params.length;
      clauses.push(`(r.return_number ILIKE $${i} OR o.order_number ILIKE $${i} OR COALESCE(o.customer_name_snapshot,'') ILIKE $${i} OR COALESCE(o.customer_phone_snapshot,'') ILIKE $${i})`);
    }

    const listRes = await query(
      `SELECT r.id, r.return_number, r.status, r.reason, r.refund_method,
              r.refund_amount, r.exchange_total, r.price_difference, r.restock_items,
              r.notes, r.created_at,
              o.id AS order_id, o.order_number, o.customer_name_snapshot, o.customer_phone_snapshot,
              b.name AS branch_name,
              COALESCE((SELECT SUM(ori.quantity)::int FROM order_return_items ori WHERE ori.order_return_id = r.id), 0) AS total_qty
       FROM order_returns r
       INNER JOIN orders o ON o.id = r.order_id
       LEFT JOIN branches b ON b.id = r.branch_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY r.created_at DESC
       LIMIT 100`,
      params
    );

    return NextResponse.json({
      ok: true,
      data: listRes.rows,
      meta: { max_exchange_days: maxDays },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[manager/exchanges:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('returns.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    const branchId = account.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const input = parsed.data;
    const maxDays = Math.max(1, Number(MAX_RETURN_EXCHANGE_DAYS || 7));

    const result = await withTransaction(async (client) => {
      const oRes = await client.query(
        `SELECT o.*, os.code AS status_code
         FROM orders o
         INNER JOIN order_statuses os ON os.id = o.status_id
         WHERE o.id = $1 AND o.branch_id = $2 AND o.deleted_at IS NULL
         FOR UPDATE OF o`,
        [input.order_id, branchId]
      );
      const order = oRes.rows[0];
      if (!order) {
        const err = new Error('Order not found in your branch.');
        err.status = 404;
        throw err;
      }
      if (order.status_code === 'cancelled') {
        const err = new Error('Cancelled orders cannot be exchanged.');
        err.status = 400;
        throw err;
      }

      const daysElapsed = getDaysElapsed(order);
      if (daysElapsed > maxDays) {
        const err = new Error(`Exchange window expired. Maximum allowed is ${maxDays} day(s) (elapsed: ${daysElapsed} day(s)).`);
        err.status = 400;
        err.code = 'EXCHANGE_WINDOW_EXPIRED';
        throw err;
      }

      let returnedValue = 0;
      let exchangeTotal = 0;
      const preparedItems = [];
      const changedVariants = new Set();

      for (const reqItem of input.items) {
        const oiRes = await client.query(
          `SELECT oi.id, oi.variant_id, oi.quantity, oi.line_total,
                  pv.cost_price, pv.name AS variant_name, p.name AS product_name
           FROM order_items oi
           INNER JOIN product_variants pv ON pv.id = oi.variant_id
           INNER JOIN products p ON p.id = oi.product_id
           WHERE oi.id = $1 AND oi.order_id = $2
           LIMIT 1`,
          [reqItem.order_item_id, order.id]
        );
        const oi = oiRes.rows[0];
        if (!oi) {
          const err = new Error('Order item not found on this order.');
          err.status = 400;
          throw err;
        }

        const alreadyRes = await client.query(
          `SELECT COALESCE(SUM(ori.quantity), 0)::int AS returned_qty
           FROM order_return_items ori
           INNER JOIN order_returns r ON r.id = ori.order_return_id
           WHERE ori.order_item_id = $1
             AND r.deleted_at IS NULL
             AND r.status NOT IN ('rejected', 'cancelled')`,
          [oi.id]
        );
        const maxQty = Math.max(0, Number(oi.quantity) - Number(alreadyRes.rows[0]?.returned_qty || 0));
        if (reqItem.quantity > maxQty) {
          const err = new Error(`Cannot exchange ${reqItem.quantity} of ${oi.product_name} (${oi.variant_name}). Max available: ${maxQty}.`);
          err.status = 400;
          throw err;
        }

        const evRes = await client.query(
          `SELECT pv.id, pv.cost_price, pv.selling_price, pv.discount, pv.discount_type,
                  pv.name AS variant_name, p.name AS product_name
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.id = $1 AND pv.deleted_at IS NULL
           LIMIT 1`,
          [reqItem.exchange_variant_id]
        );
        const exVariant = evRes.rows[0];
        if (!exVariant) {
          const err = new Error('Replacement variant not found.');
          err.status = 404;
          throw err;
        }

        const unitReturned = Number(oi.quantity) > 0 ? Number(oi.line_total) / Number(oi.quantity) : 0;
        const itemReturnedVal = Number((unitReturned * reqItem.quantity).toFixed(2));
        returnedValue += itemReturnedVal;

        const sell = Number(exVariant.selling_price || 0);
        const disc = Number(exVariant.discount || 0);
        const discAmt = exVariant.discount_type === 'percentage'
          ? (sell * Math.min(disc, 100)) / 100
          : Math.min(disc, sell);
        const exUnitPrice = Number(Math.max(sell - discAmt, 0).toFixed(2));
        const exLineTotal = Number((exUnitPrice * reqItem.exchange_quantity).toFixed(2));
        exchangeTotal += exLineTotal;

        preparedItems.push({
          order_item_id: oi.id,
          variant_id: oi.variant_id,
          cost_price: oi.cost_price,
          quantity: reqItem.quantity,
          item_returned_val: itemReturnedVal,
          item_condition: reqItem.item_condition,
          reason: reqItem.reason || input.reason,
          exchange_variant: exVariant,
          exchange_quantity: reqItem.exchange_quantity,
          exchange_unit_price: exUnitPrice,
          exchange_line_total: exLineTotal,
        });
      }

      returnedValue = Number(returnedValue.toFixed(2));
      exchangeTotal = Number(exchangeTotal.toFixed(2));
      const priceDifference = Number((exchangeTotal - returnedValue).toFixed(2));
      const netRefund = priceDifference < 0 ? Number(Math.abs(priceDifference).toFixed(2)) : 0;
      const extraPay = priceDifference > 0 ? priceDifference : 0;

      for (const pi of preparedItems) {
        if (input.restock_items && pi.item_condition !== 'damaged') {
          const stRes = await client.query(
            `SELECT id, quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`,
            [branchId, pi.variant_id]
          );
          if (stRes.rows[0]) {
            const before = Number(stRes.rows[0].quantity);
            const after = before + pi.quantity;
            await client.query(`UPDATE product_variant_stocks SET quantity = $1, updated_at = NOW() WHERE id = $2`, [after, stRes.rows[0].id]);
            await client.query(
              `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
               VALUES ($1,$2,'return_in',$3,$4,$5,$6,'order',$7,$8,$9,'manager')`,
              [branchId, pi.variant_id, pi.quantity, before, after, pi.cost_price, order.id, `Exchange return for ${order.order_number}`, account.id]
            );
          } else {
            await client.query(
              `INSERT INTO product_variant_stocks (branch_id, variant_id, quantity, reserved_quantity) VALUES ($1,$2,$3,0)`,
              [branchId, pi.variant_id, pi.quantity]
            );
            await client.query(
              `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
               VALUES ($1,$2,'return_in',$3,0,$3,$4,'order',$5,$6,$7,'manager')`,
              [branchId, pi.variant_id, pi.quantity, pi.cost_price, order.id, `Exchange return for ${order.order_number}`, account.id]
            );
          }
          changedVariants.add(pi.variant_id);
        }

        const exStRes = await client.query(
          `SELECT id, quantity, reserved_quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`,
          [branchId, pi.exchange_variant.id]
        );
        const exSt = exStRes.rows[0];
        const avail = exSt ? Number(exSt.quantity) - Number(exSt.reserved_quantity) : 0;
        if (!exSt || avail < pi.exchange_quantity) {
          const err = new Error(`Insufficient stock for replacement ${pi.exchange_variant.product_name} (${pi.exchange_variant.variant_name}) (available: ${Math.max(avail, 0)}).`);
          err.status = 400;
          throw err;
        }
        const before = Number(exSt.quantity);
        const after = before - pi.exchange_quantity;
        await client.query(`UPDATE product_variant_stocks SET quantity = $1, updated_at = NOW() WHERE id = $2`, [after, exSt.id]);
        await client.query(
          `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
           VALUES ($1,$2,'sale_out',$3,$4,$5,$6,'order',$7,$8,$9,'manager')`,
          [branchId, pi.exchange_variant.id, -pi.exchange_quantity, before, after, pi.exchange_variant.cost_price, order.id, `Exchange out for ${order.order_number}`, account.id]
        );
        changedVariants.add(pi.exchange_variant.id);
      }

      let paymentId = null;
      const pm = mapPaymentMethod(input.payment_method);
      if ((netRefund > 0 && input.payment_method !== 'store_credit') || extraPay > 0) {
        const bbRes = await client.query(
          `SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`,
          [branchId]
        );
        const bb = bbRes.rows[0] || null;
        const balance = !bb
          ? (await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`)).rows[0] || null
          : null;
        if (!bb && !balance) {
          const err = new Error('No active branch or central balance account found.');
          err.status = 400;
          throw err;
        }
        const cur = Number((bb || balance).current_balance);
        if (netRefund > 0) {
          if (cur < netRefund) {
            const err = new Error(`Insufficient balance for exchange refund. Available: ৳${cur.toFixed(2)}, Required: ৳${netRefund.toFixed(2)}.`);
            err.status = 400;
            err.code = 'INSUFFICIENT_BALANCE';
            throw err;
          }
          const payRes = await client.query(
            `INSERT INTO payments (payment_number, order_id, branch_id, balance_id, branch_balance_id, user_id, customer_id, direction, reference_type, payment_method, amount, status, received_or_paid_by, received_or_paid_by_type, notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'outflow','order_refund',$8,$9,'completed',$10,'manager',$11)
             RETURNING id`,
            [makeCode('REF'), order.id, branchId, balance?.id || null, bb?.id || null, order.user_id || null, order.customer_id || null, pm, netRefund, account.id, `Exchange refund for ${order.order_number}`]
          );
          paymentId = payRes.rows[0].id;
          const after = Number((cur - netRefund).toFixed(2));
          if (bb) {
            await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bb.id]);
            await client.query(
              `INSERT INTO transactions (transaction_number, order_id, branch_id, branch_balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
               VALUES ($1,$2,$3,$4,$5,'order_refund','debit',$6,$7,$8,$9,$10,'manager')`,
              [makeCode('TXN'), order.id, branchId, bb.id, paymentId, netRefund, cur, after, `Exchange refund for ${order.order_number}`, account.id]
            );
          } else {
            await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balance.id]);
            await client.query(
              `INSERT INTO transactions (transaction_number, order_id, branch_id, balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
               VALUES ($1,$2,$3,$4,$5,'order_refund','debit',$6,$7,$8,$9,$10,'manager')`,
              [makeCode('TXN'), order.id, branchId, balance.id, paymentId, netRefund, cur, after, `Exchange refund for ${order.order_number}`, account.id]
            );
          }
        } else if (extraPay > 0) {
          const payRes = await client.query(
            `INSERT INTO payments (payment_number, order_id, branch_id, balance_id, branch_balance_id, user_id, customer_id, direction, reference_type, payment_method, amount, status, received_or_paid_by, received_or_paid_by_type, notes)
             VALUES ($1,$2,$3,$4,$5,$6,$7,'inflow','order',$8,$9,'completed',$10,'manager',$11)
             RETURNING id`,
            [makeCode('PAY'), order.id, branchId, balance?.id || null, bb?.id || null, order.user_id || null, order.customer_id || null, pm, extraPay, account.id, `Exchange difference for ${order.order_number}`]
          );
          paymentId = payRes.rows[0].id;
          const after = Number((cur + extraPay).toFixed(2));
          if (bb) {
            await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bb.id]);
            await client.query(
              `INSERT INTO transactions (transaction_number, order_id, branch_id, branch_balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
               VALUES ($1,$2,$3,$4,$5,'order_payment','credit',$6,$7,$8,$9,$10,'manager')`,
              [makeCode('TXN'), order.id, branchId, bb.id, paymentId, extraPay, cur, after, `Exchange difference for ${order.order_number}`, account.id]
            );
          } else {
            await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balance.id]);
            await client.query(
              `INSERT INTO transactions (transaction_number, order_id, branch_id, balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
               VALUES ($1,$2,$3,$4,$5,'order_payment','credit',$6,$7,$8,$9,$10,'manager')`,
              [makeCode('TXN'), order.id, branchId, balance.id, paymentId, extraPay, cur, after, `Exchange difference for ${order.order_number}`, account.id]
            );
          }
        }
      }

      const exchangeNumber = makeCode('EXC');
      const rRes = await client.query(
        `INSERT INTO order_returns
           (return_number, order_id, branch_id, user_id, customer_id, request_type, status, reason,
            refund_method, refund_amount, exchange_total, price_difference, payment_id, restock_items,
            reviewed_by, reviewed_by_type, reviewed_at, notes)
         VALUES ($1,$2,$3,$4,$5,'exchange',$6,$7,$8,$9,$10,$11,$12,$13,$14,'manager',NOW(),$15)
         RETURNING id, return_number, status, refund_amount, exchange_total, price_difference, created_at`,
        [exchangeNumber, order.id, branchId, order.user_id || null, order.customer_id || null, netRefund > 0 ? 'refunded' : 'received', input.reason, input.payment_method, netRefund, exchangeTotal, priceDifference, paymentId, input.restock_items, account.id, input.notes || null]
      );
      const created = rRes.rows[0];

      for (const pi of preparedItems) {
        await client.query(
          `INSERT INTO order_return_items
             (order_return_id, order_item_id, variant_id, quantity, refund_amount,
              exchange_variant_id, exchange_quantity, exchange_unit_price, exchange_line_total,
              item_condition, reason)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [created.id, pi.order_item_id, pi.variant_id, pi.quantity, pi.item_returned_val, pi.exchange_variant.id, pi.exchange_quantity, pi.exchange_unit_price, pi.exchange_line_total, pi.item_condition, pi.reason]
        );
      }

      return { ...created, order_number: order.order_number, _changedVariants: Array.from(changedVariants) };
    });

    const changedVariants = result._changedVariants || [];
    delete result._changedVariants;
    if (changedVariants.length > 0) {
      await syncStockAndPurgeCarts(changedVariants, branchId, 'manager:exchange');
    }

    await logManagerActivity({
      account,
      branchId,
      module: 'exchanges',
      action: 'create',
      entityType: 'order_returns',
      entityId: result.id,
      description: `${result.return_number} for ${result.order_number}`,
      request,
    });

    return NextResponse.json({ ok: true, message: 'Exchange processed successfully.', data: result }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[manager/exchanges:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
