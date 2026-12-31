import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';
import { emitStockUpdate } from '@/lib/socket/server';
import { syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { normalizePhone } from '@/lib/phone';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';

const saleSchema = z.object({
  branch_id: z.string().uuid().optional(),
  customer_name: z.string().trim().min(1).max(150).default('Walk-in Customer'),
  customer_phone: z.string().trim().min(4).max(30).default('0000000000'),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'other']).default('cash'),
  discount_amount: z.coerce.number().min(0).default(0),
  tax_amount: z.coerce.number().min(0).default(0),
  paid_amount: z.coerce.number().min(0).optional(),
  note: z.string().max(1000).optional(),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive(),
    unit_price: z.coerce.number().min(0).optional(),
  })).min(1, 'At least one item is required'),
});

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('pos.sale');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    let branchId = searchParams.get('branch_id') || null;
    if (!branchId) {
      const br = await query(`SELECT id FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC LIMIT 1`);
      branchId = br.rows[0]?.id || null;
    }
    const params = [];
    const clauses = ['pv.deleted_at IS NULL', 'pv.is_active = TRUE', 'p.deleted_at IS NULL', 'p.is_pos_visible = TRUE'];
    if (q) {
      params.push(`%${q}%`, q);
      clauses.push(`(p.name ILIKE $${params.length - 1} OR pv.name ILIKE $${params.length - 1} OR pv.barcode = $${params.length})`);
    }
    let stockJoin = 'LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id';
    if (branchId) {
      params.push(branchId);
      stockJoin = `LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id AND s.branch_id = $${params.length}`;
    }
    const res = await query(
      `SELECT pv.id AS variant_id, p.name AS product_name, pv.name AS variant_name, pv.barcode,
              pv.selling_price, pv.discount, pv.discount_type,
              COALESCE(
                (SELECT pvi.image_url FROM product_variant_images pvi
                 WHERE pvi.variant_id = pv.id
                 ORDER BY pvi.is_primary DESC, pvi.sort_order ASC, pvi.created_at ASC
                 LIMIT 1),
                (SELECT pvi2.image_url FROM product_variant_images pvi2
                 WHERE pvi2.product_id = pv.product_id
                 ORDER BY pvi2.is_primary DESC, pvi2.sort_order ASC, pvi2.created_at ASC
                 LIMIT 1)
              ) AS image_url,
              ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
              GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
              COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int AS available_stock
       FROM product_variants pv
       INNER JOIN products p ON p.id = pv.product_id
       ${stockJoin}
       WHERE ${clauses.join(' AND ')}
       GROUP BY pv.id, p.name
       ORDER BY p.name ASC LIMIT 30`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[admin/sale:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('pos.sale');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const body = await request.json().catch(() => null);
    const parsed = saleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const input = parsed.data;
    let branchId = input.branch_id || null;
    if (!branchId) {
      const br = await query(`SELECT id FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC LIMIT 1`);
      branchId = br.rows[0]?.id;
    }
    if (!branchId) return NextResponse.json({ ok: false, error: 'No active branch found.' }, { status: 400 });

    const sale = await withTransaction(async (client) => {
      const customerPhone = normalizePhone(input.customer_phone) || '00000000000';
      const matchedUserRes = await client.query(
        `SELECT id FROM users WHERE (phone = $1 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $1) AND deleted_at IS NULL LIMIT 1`,
        [customerPhone]
      );
      const matchedUserId = matchedUserRes.rows[0]?.id || null;

      const custRes = await client.query(
        `INSERT INTO customers (name, phone, user_id, total_orders)
         VALUES ($1, $2, $3, 1)
         ON CONFLICT (phone) DO UPDATE SET
           name = COALESCE(NULLIF(EXCLUDED.name, 'Walk-in Customer'), customers.name),
           user_id = COALESCE(customers.user_id, EXCLUDED.user_id),
           total_orders = customers.total_orders + 1,
           updated_at = NOW()
         RETURNING id, name, phone, user_id`,
        [input.customer_name, customerPhone, matchedUserId]
      );
      const customer = custRes.rows[0];
      const statusRes = await client.query(`SELECT id FROM order_statuses WHERE code = 'completed' LIMIT 1`);
      const statusId = statusRes.rows[0]?.id;
      if (!statusId) throw new Error('Order status "completed" not seeded.');

      let subtotal = 0;
      let itemDiscountTotal = 0;
      const prepared = [];
      const mergedItemsMap = new Map();
      for (const item of input.items) {
        const existing = mergedItemsMap.get(item.variant_id);
        if (existing) {
          existing.quantity += item.quantity;
        } else {
          mergedItemsMap.set(item.variant_id, { ...item });
        }
      }
      for (const item of mergedItemsMap.values()) {
        const varRes = await client.query(
          `SELECT pv.id, pv.product_id, pv.barcode, pv.name AS variant_name, pv.selling_price, pv.cost_price,
                  pv.discount, pv.discount_type, p.name AS product_name
           FROM product_variants pv INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.id = $1 AND pv.deleted_at IS NULL LIMIT 1`,
          [item.variant_id]
        );
        const v = varRes.rows[0];
        if (!v) throw new Error(`Variant not found: ${item.variant_id}`);
        const stRes = await client.query(
          `SELECT id, quantity, reserved_quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`,
          [branchId, item.variant_id]
        );
        const st = stRes.rows[0];
        const available = st ? Number(st.quantity) - Number(st.reserved_quantity) : 0;
        if (!st || available <= 0 || available < item.quantity) {
          throw new Error(`Insufficient stock for ${v.product_name} (${v.variant_name}) (available: ${Math.max(available, 0)}).`);
        }
        const unitPrice = item.unit_price !== undefined ? Number(item.unit_price) : Number(v.selling_price);
        const discVal = Number(v.discount || 0);
        const unitDiscount = item.unit_price !== undefined
          ? 0
          : (v.discount_type === 'percentage'
            ? Number(((unitPrice * Math.min(discVal, 100)) / 100).toFixed(2))
            : Number(Math.min(discVal, unitPrice).toFixed(2)));
        const lineDiscount = Number((unitDiscount * item.quantity).toFixed(2));
        const grossLine = unitPrice * item.quantity;
        const lineTotal = Math.max(grossLine - lineDiscount, 0);
        subtotal += grossLine;
        itemDiscountTotal += lineDiscount;
        prepared.push({ ...v, quantity: item.quantity, unit_price: unitPrice, line_discount: lineDiscount, line_total: lineTotal, stock_id: st.id, qty_before: st.quantity, qty_after: st.quantity - item.quantity });
      }

      const totalDiscount = Number((itemDiscountTotal + input.discount_amount).toFixed(2));
      const totalAmount = Number(Math.max(subtotal - totalDiscount + input.tax_amount, 0).toFixed(2));
      const paidRaw = input.paid_amount !== undefined ? Number(input.paid_amount) : totalAmount;
      if (!Number.isFinite(paidRaw) || paidRaw < totalAmount) {
        throw new Error(`Paid amount (৳${Number.isFinite(paidRaw) ? paidRaw.toFixed(2) : '0.00'}) is less than required total (৳${totalAmount.toFixed(2)}).`);
      }
      const appliedPaid = Number(totalAmount.toFixed(2));
      const changeAmount = Number(Math.max(paidRaw - totalAmount, 0).toFixed(2));
      const paymentStatus = 'paid';
      const orderNumber = makeCode('POS');

      const oRes = await client.query(
        `INSERT INTO orders (order_number, invoice_number, channel, branch_id, user_id, customer_id, status_id, sold_by, sold_by_type,
           customer_name_snapshot, customer_phone_snapshot, subtotal, discount_amount, tax_amount, total_amount, paid_amount,
           change_amount, payment_method, payment_status, stock_state, delivery_method, internal_note, placed_at, completed_at)
         VALUES ($1,$2,'pos',$3,$4,$5,$6,$7,'admin',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'deducted','pos_handover',$18,NOW(),NOW())
         RETURNING id, order_number, invoice_number, total_amount, paid_amount, due_amount, change_amount, payment_status`,
        [orderNumber, orderNumber, branchId, customer.user_id || null, customer.id, statusId, account.id, customer.name, customer.phone, subtotal, totalDiscount, input.tax_amount, totalAmount, appliedPaid, changeAmount, input.payment_method, paymentStatus, input.note || null]
      );
      const order = oRes.rows[0];
      const brInfoRes = await client.query(
        `SELECT name, phone, email,
                NULLIF(CONCAT_WS(', ', NULLIF(address_line_1, ''), NULLIF(address_line_2, ''), NULLIF(city, ''), NULLIF(state, '')), '') AS address
         FROM branches WHERE id = $1 LIMIT 1`,
        [branchId]
      );
      const branchInfo = brInfoRes.rows[0] || {};

      for (const pi of prepared) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, discount_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [order.id, pi.product_id, pi.id, pi.quantity, pi.unit_price, pi.line_discount, pi.line_total]
        );
        await client.query(`UPDATE product_variant_stocks SET quantity = $1, updated_at = NOW() WHERE id = $2`, [pi.qty_after, pi.stock_id]);
        await client.query(
          `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
           VALUES ($1,$2,'sale_out',$3,$4,$5,$6,'order',$7,$8,$9,'admin')`,
          [branchId, pi.id, -pi.quantity, pi.qty_before, pi.qty_after, pi.cost_price, order.id, `POS ${order.order_number}`, account.id]
        );
      }

      if (appliedPaid > 0) {
        const bbRes = await client.query(
          `SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`,
          [branchId]
        );
        const bb = bbRes.rows[0] || null;
        const balance = !bb
          ? (await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`)).rows[0] || null
          : null;
        const payRes = await client.query(
          `INSERT INTO payments (payment_number, order_id, branch_id, balance_id, branch_balance_id, user_id, customer_id, direction, reference_type, payment_method, amount, status, received_or_paid_by, received_or_paid_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'inflow','order',$8,$9,'completed',$10,'admin') RETURNING id`,
          [makeCode('PAY'), order.id, branchId, balance?.id || null, bb?.id || null, customer.user_id || null, customer.id, input.payment_method, appliedPaid, account.id]
        );
        if (bb) {
          const before = Number(bb.current_balance);
          const after = before + appliedPaid;
          await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bb.id]);
          await client.query(
            `INSERT INTO transactions (transaction_number, order_id, branch_id, branch_balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'order_payment','credit',$6,$7,$8,$9,$10,'admin')`,
            [makeCode('TXN'), order.id, branchId, bb.id, payRes.rows[0].id, appliedPaid, before, after, `POS sale ${order.order_number}`, account.id]
          );
        } else if (balance) {
          const before = Number(balance.current_balance);
          const after = before + appliedPaid;
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balance.id]);
          await client.query(
            `INSERT INTO transactions (transaction_number, order_id, branch_id, balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'order_payment','credit',$6,$7,$8,$9,$10,'admin')`,
            [makeCode('TXN'), order.id, branchId, balance.id, payRes.rows[0].id, appliedPaid, before, after, `POS sale ${order.order_number}`, account.id]
          );
        }
      }
      // Calculate order profit and distribute to shareholder wallets by share %
      const orderRevenue = Math.max(Number((subtotal - totalDiscount).toFixed(2)), 0);
      const orderCogs = Number(prepared.reduce((s, pi) => s + Number(pi.cost_price || 0) * Number(pi.quantity || 0), 0).toFixed(2));
      const orderNetProfit = Number((orderRevenue - orderCogs).toFixed(2));
      if (orderNetProfit > 0) {
        const prfRes = await client.query(
          `INSERT INTO profits
             (profit_code, branch_id, order_id, period_type, period_start, period_end,
              total_revenue, total_cost_of_goods, total_expenses, other_income, tax_amount,
              currency, distribution_status, distributed_amount, retained_amount, notes, calculated_by, calculated_by_type, approved_by, approved_by_type, approved_at)
           VALUES ($1,$2,$3,'order',CURRENT_DATE,CURRENT_DATE,$4,$5,0,0,0,'BDT','undistributed',0,$6,$7,$8,'admin',$8,'admin',NOW())
           RETURNING id`,
          [makeCode('PRF'), branchId, order.id, orderRevenue, orderCogs, orderNetProfit, `Order profit ${order.order_number}`, account.id]
        );
        const profitId = prfRes.rows[0].id;
        const shRes = await client.query(
          `WITH sh_pct AS (
             SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS pct
             FROM shares GROUP BY shareholder_id
           )
           SELECT sh.id, p.pct
           FROM shareholders sh
           INNER JOIN sh_pct p ON p.shareholder_id = sh.id
           WHERE sh.deleted_at IS NULL AND sh.status = 'active' AND p.pct > 0
           ORDER BY p.pct DESC, sh.id ASC`
        );
        if (shRes.rowCount > 0) {
          const totalPct = shRes.rows.reduce((s, r) => s + Number(r.pct), 0);
          const targetDist = Number(((orderNetProfit * Math.min(totalPct, 100)) / 100).toFixed(2));
          let running = 0;
          for (let i = 0; i < shRes.rows.length; i += 1) {
            const sh = shRes.rows[i];
            const pct = Number(sh.pct);
            const isLast = i === shRes.rows.length - 1;
            const shareAmt = isLast
              ? Math.max(Number((targetDist - running).toFixed(2)), 0)
              : Number(((orderNetProfit * pct) / 100).toFixed(2));
            running = Number((running + shareAmt).toFixed(2));
            if (shareAmt <= 0) continue;

            await client.query(
              `INSERT INTO profit_allocations (profit_id, shareholder_id, ownership_percentage, allocated_amount, status)
               VALUES ($1,$2,$3,$4,'credited')
               ON CONFLICT (profit_id, shareholder_id) DO NOTHING`,
              [profitId, sh.id, pct, shareAmt]
            );
            await client.query(
              `INSERT INTO shareholder_wallets (shareholder_id) VALUES ($1) ON CONFLICT (shareholder_id) DO NOTHING`,
              [sh.id]
            );
            const wRes = await client.query(
              `SELECT id, current_balance FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`,
              [sh.id]
            );
            const wallet = wRes.rows[0];
            const wBefore = Number(wallet.current_balance);
            const wAfter = Number((wBefore + shareAmt).toFixed(2));
            await client.query(
              `UPDATE shareholder_wallets SET total_profit_earned = total_profit_earned + $1, updated_at = NOW() WHERE id = $2`,
              [shareAmt, wallet.id]
            );
            await client.query(
              `INSERT INTO shareholder_wallet_transactions
                 (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
               VALUES ($1,$2,$3,'order_profit',$4,'credit',$5,$6,$7,'BDT',$8,$9::jsonb,$10,'admin')`,
              [
                makeCode('WTXN'), wallet.id, sh.id, order.id, shareAmt, wBefore, wAfter,
                `Profit (${pct.toFixed(2)}%) from order ${order.order_number}`,
                JSON.stringify({ order_number: order.order_number, profit_id: profitId, share_percentage: pct }),
                account.id,
              ]
            );
          }
          const retained = Math.max(Number((orderNetProfit - running).toFixed(2)), 0);
          const distStatus = running >= orderNetProfit - 0.01 ? 'distributed' : running > 0 ? 'partially_distributed' : 'undistributed';
          await client.query(
            `UPDATE profits SET distributed_amount = $1, retained_amount = $2, distribution_status = $3, updated_at = NOW() WHERE id = $4`,
            [running, retained, distStatus, profitId]
          );
        }
      }

      return {
        ...order,
        branch_name: branchInfo.name || '',
        branch_phone: branchInfo.phone || '',
        branch_email: branchInfo.email || '',
        branch_address: branchInfo.address || '',
        received_amount: paidRaw,
        change_amount: changeAmount,
        customer,
        _stockItems: prepared.map((pi) => ({ variant_id: pi.id, barcode: pi.barcode, quantity: pi.qty_after, change: -pi.quantity })),
      };
    });

    const stockItems = sale._stockItems || [];
    delete sale._stockItems;
    await syncStockAndPurgeCarts(stockItems.map((i) => i.variant_id), branchId, 'admin_pos_sale');
    void emitStockUpdate;

    const notifyPhone = normalizePhone(sale.customer?.phone);
    if (notifyPhone && !/^0+$/.test(notifyPhone) && notifyPhone.length >= 10) {
      const returnText = Number(sale.change_amount || 0) > 0 ? ` Return: BDT ${Number(sale.change_amount).toFixed(2)}.` : '';
      sendSms({
        phone: notifyPhone,
        message: `Thank you for shopping at ${SITE_NAME}! Invoice: ${sale.order_number}. Total: BDT ${Number(sale.total_amount).toFixed(2)}. Paid: BDT ${Number(sale.received_amount ?? sale.paid_amount).toFixed(2)}.${returnText}`,
        purpose: 'order_confirmation',
        clientRef: `pos-${sale.order_number}`,
      }).catch((err) => console.error('[admin/sale:sms]', err?.message || err));
    }

    await logAdminActivity({ account, branchId, module: 'pos', action: 'sale', entityType: 'orders', entityId: sale.id, description: `POS ${sale.order_number}`, request });
    return NextResponse.json({ ok: true, message: 'POS sale completed', data: sale }, { status: 201 });
  } catch (err) {
    if (err?.message?.includes('Insufficient stock') || err?.message?.includes('not found') || err?.message?.includes('Paid amount')) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    console.error('[admin/sale:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

