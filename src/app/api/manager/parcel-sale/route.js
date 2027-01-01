import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { recordOrderProfit, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { normalizePhone } from '@/lib/phone';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';
import {
  createPathaoOrder,
  getPathaoPublicStatus,
  isPathaoConfigured,
} from '@/lib/couriers/pathao';
import {
  createSteadfastOrder,
  getSteadfastPublicStatus,
  isSteadfastConfigured,
} from '@/lib/couriers/steadfast';

const parcelSaleSchema = z.object({
  customer_name: z.string().trim().min(1, 'Customer name is required').max(150),
  customer_phone: z.string().trim().min(6, 'Customer phone is required').max(30),
  customer_email: z.string().trim().email().or(z.literal('')).optional(),
  shipping_address: z.string().trim().min(5, 'Full delivery address is required').max(500),
  shipping_city: z.string().trim().max(100).optional().default(''),
  shipping_state: z.string().trim().max(100).optional().default(''),
  channel: z.enum(['phone', 'social', 'online']).default('phone'),
  courier: z.enum(['pathao', 'steadfast', 'later']).default('later'),
  recipient_city: z.coerce.number().int().positive().optional(),
  recipient_zone: z.coerce.number().int().positive().optional(),
  recipient_area: z.coerce.number().int().positive().optional(),
  item_weight: z.coerce.number().min(0.5).optional().default(0.5),
  delivery_type: z.coerce.number().int().optional().default(48),
  store_id: z.coerce.number().int().positive().optional(),
  payment_mode: z.enum(['cod', 'partial', 'paid']).default('cod'),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'cod', 'other']).default('cash'),
  advance_amount: z.coerce.number().min(0).optional().default(0),
  balance_id: z.string().uuid().nullable().optional(),
  shipping_charge: z.coerce.number().min(0).optional().default(0),
  discount_amount: z.coerce.number().min(0).optional().default(0),
  customer_note: z.string().max(500).optional().default(''),
  internal_note: z.string().max(1000).optional().default(''),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive(),
  })).min(1, 'At least one item is required'),
});

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('pos.sale');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || '').trim();
    const params = [branchId];
    const clauses = ['pv.deleted_at IS NULL', 'pv.is_active = TRUE', 'p.deleted_at IS NULL'];
    if (q) {
      params.push(`%${q}%`, q);
      clauses.push(`(p.name ILIKE $${params.length - 1} OR pv.name ILIKE $${params.length - 1} OR pv.barcode = $${params.length})`);
    }

    const [itemsRes, balancesRes] = await Promise.all([
      query(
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
         LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id AND s.branch_id = $1
         WHERE ${clauses.join(' AND ')}
         GROUP BY pv.id, p.name
         ORDER BY p.name ASC
         LIMIT 50`,
        params
      ),
      query(`SELECT bb.id, b.name, 'branch_cash' AS account_type, bb.current_balance, TRUE AS is_default FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.branch_id = $1 AND bb.is_active = TRUE ORDER BY bb.currency ASC`, [branchId]),
    ]);

    return NextResponse.json({
      ok: true,
      data: itemsRes.rows,
      meta: {
        balances: balancesRes.rows,
        couriers: {
          pathao: getPathaoPublicStatus(),
          steadfast: getSteadfastPublicStatus(),
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/parcel-sale:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('pos.sale');
    if (!auth.ok) return auth.response;
    const account = auth.manager;

    const body = await request.json().catch(() => null);
    const parsed = parcelSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const input = parsed.data;

    if (input.courier === 'pathao' && !isPathaoConfigured()) {
      return NextResponse.json({
        ok: false,
        code: 'PATHAO_NOT_CONFIGURED',
        error: 'Pathao API keys are not configured in .env. Set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID, or choose "Assign Courier Later".',
      }, { status: 503 });
    }
    if (input.courier === 'steadfast' && !isSteadfastConfigured()) {
      return NextResponse.json({
        ok: false,
        code: 'STEADFAST_NOT_CONFIGURED',
        error: 'Steadfast API keys are not configured in .env. Set STEADFAST_API_KEY and STEADFAST_SECRET_KEY, or choose "Assign Courier Later".',
      }, { status: 503 });
    }

    const phone = normalizePhone(input.customer_phone);
    if (!phone || phone.length < 10) {
      return NextResponse.json({ ok: false, error: 'Please provide a valid customer phone number.' }, { status: 422 });
    }

    const created = await withTransaction(async (client) => {
      const matchedUserRes = await client.query(
        `SELECT id FROM users WHERE (phone = $1 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $1) AND deleted_at IS NULL LIMIT 1`,
        [phone]
      );
      const matchedUserId = matchedUserRes.rows[0]?.id || null;

      const custRes = await client.query(
        `INSERT INTO customers (name, phone, email, user_id, total_orders)
         VALUES ($1, $2, $3, $4, 1)
         ON CONFLICT (phone) DO UPDATE SET
           name = COALESCE(NULLIF(EXCLUDED.name, ''), customers.name),
           email = COALESCE(EXCLUDED.email, customers.email),
           user_id = COALESCE(customers.user_id, EXCLUDED.user_id),
           total_orders = customers.total_orders + 1,
           updated_at = NOW()
         RETURNING id, name, phone, email, user_id`,
        [input.customer_name, phone, input.customer_email || null, matchedUserId]
      );
      const customer = custRes.rows[0];

      const statusRes = await client.query(`SELECT id FROM order_statuses WHERE code = 'confirmed' LIMIT 1`);
      const confirmedStatusId = statusRes.rows[0]?.id;
      if (!confirmedStatusId) throw new Error('Order status "confirmed" not seeded.');

      const branchId = account.branch_id;
      if (!branchId) throw new Error('Branch assignment is required to create parcel orders.');


      const merged = new Map();
      for (const item of input.items) {
        const prev = merged.get(item.variant_id);
        if (prev) prev.quantity += item.quantity;
        else merged.set(item.variant_id, { ...item });
      }

      let subtotal = 0;
      let itemDiscountTotal = 0;
      let totalQty = 0;
      const prepared = [];

      for (const item of merged.values()) {
        const varRes = await client.query(
          `SELECT pv.id, pv.product_id, pv.barcode, pv.name AS variant_name, pv.selling_price, pv.cost_price,
                  pv.discount, pv.discount_type, p.name AS product_name
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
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
        if (!st || available < item.quantity) {
          throw new Error(`Insufficient stock for ${v.product_name} (${v.variant_name}) (available: ${Math.max(available, 0)}).`);
        }

        const unitPrice = Number(v.selling_price);
        const discVal = Number(v.discount || 0);
        const unitDiscount = v.discount_type === 'percentage'
          ? Number(((unitPrice * Math.min(discVal, 100)) / 100).toFixed(2))
          : Number(Math.min(discVal, unitPrice).toFixed(2));
        const lineDiscount = Number((unitDiscount * item.quantity).toFixed(2));
        const grossLine = unitPrice * item.quantity;
        const lineTotal = Math.max(grossLine - lineDiscount, 0);

        subtotal += grossLine;
        itemDiscountTotal += lineDiscount;
        totalQty += item.quantity;
        prepared.push({
          ...v,
          quantity: item.quantity,
          unit_price: unitPrice,
          line_discount: lineDiscount,
          line_total: lineTotal,
          stock_id: st.id,
          reserved_before: Number(st.reserved_quantity),
          reserved_after: Number(st.reserved_quantity) + item.quantity,
          qty_before: Number(st.quantity),
        });
      }

      const totalDiscount = Number((itemDiscountTotal + input.discount_amount).toFixed(2));
      let deliveryZoneId = null;
      let shippingCharge = Number(input.shipping_charge || 0);
      const zoneCandidate = String(input.shipping_city || input.shipping_state || '').trim();
      if (zoneCandidate) {
        const zRes = await client.query(`SELECT id, delivery_charge FROM delivery_zones WHERE is_active = TRUE AND LOWER(district_name) = LOWER($1) LIMIT 1`, [zoneCandidate]);
        if (zRes.rows[0]) {
          deliveryZoneId = zRes.rows[0].id;
          if (!input.shipping_charge || Number(input.shipping_charge) <= 0) shippingCharge = Number(zRes.rows[0].delivery_charge);
        }
      }
      const totalAmount = Number(Math.max(subtotal - totalDiscount + shippingCharge, 0).toFixed(2));

      let appliedPaid = 0;
      if (input.payment_mode === 'paid') {
        appliedPaid = totalAmount;
      } else if (input.payment_mode === 'partial') {
        appliedPaid = Number(Math.min(Math.max(input.advance_amount || 0, 0), totalAmount).toFixed(2));
      }
      const paymentStatus = appliedPaid >= totalAmount && totalAmount > 0 ? 'paid' : appliedPaid > 0 ? 'partial' : 'unpaid';
      const orderPaymentMethod = appliedPaid === 0 ? 'cod' : (input.payment_method === 'cod' ? 'cash' : input.payment_method);
      const orderNumber = makeCode('PRC');

      const shippingSnapshot = {
        recipient_name: customer.name,
        phone: customer.phone,
        address_line_1: input.shipping_address,
        city: input.shipping_city || '',
        state: input.shipping_state || '',
        ...(input.recipient_city ? { pathao_city_id: input.recipient_city } : {}),
        ...(input.recipient_zone ? { pathao_zone_id: input.recipient_zone } : {}),
        ...(input.recipient_area ? { pathao_area_id: input.recipient_area } : {}),
        item_weight: input.item_weight || 0.5,
      };

      const oRes = await client.query(
        `INSERT INTO orders (
           order_number, invoice_number, branch_id, delivery_zone_id, channel, user_id, customer_id, status_id, sold_by, sold_by_type,
           customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot, shipping_address_snapshot,
           subtotal, discount_amount, shipping_charge, total_amount, paid_amount, change_amount,
           payment_method, payment_status, stock_state, delivery_method,
           customer_note, internal_note, placed_at, confirmed_at
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'manager',$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,0,$19,$20,'reserved','courier',$21,$22,NOW(),NOW())
         RETURNING id, order_number, invoice_number, branch_id, channel, subtotal, discount_amount, shipping_charge, total_amount, paid_amount, due_amount, payment_method, payment_status, stock_state, delivery_method, shipping_address_snapshot`,
        [
          orderNumber, orderNumber, branchId, deliveryZoneId, input.channel, customer.user_id || null, customer.id, confirmedStatusId, account.id,
          customer.name, customer.phone, customer.email || null, JSON.stringify(shippingSnapshot),
          subtotal, totalDiscount, shippingCharge, totalAmount, appliedPaid,
          orderPaymentMethod, paymentStatus,
          input.customer_note || null, input.internal_note || null,
        ]
      );
      const order = oRes.rows[0];

      for (const pi of prepared) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, discount_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [order.id, pi.product_id, pi.id, pi.quantity, pi.unit_price, pi.line_discount, pi.line_total]
        );
        await client.query(
          `UPDATE product_variant_stocks SET reserved_quantity = $1, updated_at = NOW() WHERE id = $2`,
          [pi.reserved_after, pi.stock_id]
        );
        await client.query(
          `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
           VALUES ($1,$2,'reservation',$3,$4,$5,$6,'order',$7,$8,$9,'manager')`,
          [branchId, pi.id, -pi.quantity, pi.qty_before - pi.reserved_before, pi.qty_before - pi.reserved_after, pi.cost_price, order.id, `Parcel reserve ${order.order_number}`, account.id]
        );
      }

      if (appliedPaid > 0) {
        const balance = input.balance_id
          ? (await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 AND branch_id = $2 AND is_active = TRUE FOR UPDATE`, [input.balance_id, branchId])).rows[0]
          : (await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [branchId])).rows[0];
        if (!balance) throw new Error('No active branch balance account found.');
        const payRes = await client.query(
          `INSERT INTO payments (payment_number, order_id, branch_id, branch_balance_id, user_id, customer_id, direction, reference_type, payment_method, amount, status, received_or_paid_by, received_or_paid_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,'inflow','order',$7,$8,'completed',$9,'manager') RETURNING id`,
          [makeCode('PAY'), order.id, branchId, balance.id, customer.user_id || null, customer.id, orderPaymentMethod, appliedPaid, account.id]
        );
        const before = Number(balance.current_balance);
        const after = Number((before + appliedPaid).toFixed(2));
        await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balance.id]);
        await client.query(
          `INSERT INTO transactions (transaction_number, order_id, branch_id, branch_balance_id, payment_id, transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,$5,'order_payment','credit',$6,$7,$8,$9,$10,'manager')`,
          [makeCode('TXN'), order.id, branchId, balance.id, payRes.rows[0].id, appliedPaid, before, after, `Parcel sale advance ${order.order_number}`, account.id]
        );
        if (paymentStatus === 'paid') {
          await recordOrderProfit(client, order, { id: account.id, type: 'manager' });
        }
      }

      await client.query(
        `INSERT INTO order_status_history (order_id, to_status_id, changed_by, changed_by_type, note)
         VALUES ($1,$2,$3,'manager','Parcel shipping order created')`,
        [order.id, confirmedStatusId, account.id]
      );

      return {
        order,
        customer,
        confirmedStatusId,
        totalQty,
        items: prepared.map((p) => ({
          variant_id: p.id,
          name: `${p.product_name}${p.variant_name && p.variant_name !== 'Default' ? ` · ${p.variant_name}` : ''}`,
          quantity: p.quantity,
          unit_price: p.unit_price,
          discount_amount: p.line_discount,
          line_total: p.line_total,
        })),
      };
    });

    await syncStockAndPurgeCarts(created.items.map((i) => i.variant_id), created.order.branch_id, 'manager:parcel_sale');

    let courierData = null;
    let courierWarning = null;
    const codAmount = Math.max(Number(created.order.total_amount) - Number(created.order.paid_amount || 0), 0);
    const fullAddress = [input.shipping_address, input.shipping_state, input.shipping_city].filter(Boolean).join(', ');
    const itemDesc = created.items.map((i) => `${i.name} x${i.quantity}`).join(', ').slice(0, 240);

    if (input.courier === 'pathao' || input.courier === 'steadfast') {
      try {
        const dispatch = input.courier === 'pathao'
          ? await createPathaoOrder({
              merchantOrderId: created.order.order_number,
              recipientName: created.customer.name,
              recipientPhone: created.customer.phone,
              recipientAddress: fullAddress,
              recipientCity: input.recipient_city || 1,
              recipientZone: input.recipient_zone || 1,
              recipientArea: input.recipient_area || null,
              deliveryType: input.delivery_type || 48,
              itemQuantity: created.totalQty,
              itemWeight: input.item_weight || 0.5,
              amountToCollect: codAmount,
              itemDescription: itemDesc,
              specialInstruction: input.customer_note || '',
              storeId: input.store_id || null,
            })
          : await createSteadfastOrder({
              invoice: created.order.order_number,
              recipientName: created.customer.name,
              recipientPhone: created.customer.phone,
              recipientAddress: fullAddress,
              codAmount,
              note: input.customer_note || '',
              itemDescription: itemDesc,
            });

        courierData = await withTransaction(async (client) => {
          const shipSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'shipped' LIMIT 1`);
          const r = await client.query(
            `UPDATE orders
             SET status_id = COALESCE($1, status_id),
                 courier_provider = $2,
                 courier_name = $3,
                 courier_consignment_id = $4,
                 courier_tracking_code = $5,
                 tracking_number = $5,
                 courier_status = $6,
                 courier_response = $7::jsonb,
                 shipped_at = NOW(),
                 updated_at = NOW()
             WHERE id = $8
             RETURNING courier_provider, courier_name, courier_consignment_id, courier_tracking_code, courier_status`,
            [
              shipSt.rows[0]?.id || null,
              dispatch.provider,
              dispatch.provider === 'pathao' ? 'Pathao' : 'Steadfast',
              dispatch.consignment_id,
              dispatch.tracking_code,
              dispatch.status,
              JSON.stringify(dispatch.raw),
              created.order.id,
            ]
          );
          if (shipSt.rows[0]) {
            await client.query(
              `INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type, note)
               VALUES ($1,$2,$3,$4,'manager',$5)`,
              [created.order.id, created.confirmedStatusId, shipSt.rows[0].id, account.id, `Dispatched to ${dispatch.provider} (${dispatch.consignment_id})`]
            );
          }
          return r.rows[0];
        });
      } catch (dispatchErr) {
        courierWarning = dispatchErr?.message || `Failed to dispatch to ${input.courier}. Order saved as Confirmed — retry from ${input.courier} panel.`;
      }
    }

    if (phone && !/^0+$/.test(phone) && phone.length >= 10) {
      const trackNote = courierData?.courier_tracking_code ? ` Tracking: ${courierData.courier_tracking_code}.` : '';
      const codNote = codAmount > 0 ? ` COD due: BDT ${codAmount.toFixed(2)}.` : ' Paid in full.';
      sendSms({
        phone,
        message: `${SITE_NAME}: Parcel order ${created.order.order_number} confirmed! Total: BDT ${Number(created.order.total_amount).toFixed(2)}.${codNote}${trackNote}`,
        purpose: 'order_confirmation',
        clientRef: `parcel-${created.order.order_number}`,
      }).catch((err) => console.error('[manager/parcel-sale:sms]', err?.message || err));
    }

    await logManagerActivity({
      account,
      module: 'parcel-sale',
      action: 'create',
      entityType: 'orders',
      entityId: created.order.id,
      description: `Parcel ${created.order.order_number} (${input.courier})`,
      request,
    });

    return NextResponse.json({
      ok: true,
      message: courierWarning
        ? `Order ${created.order.order_number} saved, but courier dispatch failed: ${courierWarning}`
        : courierData
          ? `Parcel order ${created.order.order_number} dispatched to ${courierData.courier_name}.`
          : `Parcel order ${created.order.order_number} created (ready to dispatch).`,
      courier_warning: courierWarning,
      data: {
        ...created.order,
        ...(courierData || {}),
        customer_name_snapshot: created.customer.name,
        customer_phone_snapshot: created.customer.phone,
        status_code: courierData ? 'shipped' : 'confirmed',
        items: created.items,
      },
    }, { status: 201 });
  } catch (err) {
    if (err?.message?.includes('Insufficient stock') || err?.message?.includes('not found') || err?.message?.includes('No active central balance')) {
      return NextResponse.json({ ok: false, error: err.message }, { status: 400 });
    }
    console.error('[api/manager/parcel-sale:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
