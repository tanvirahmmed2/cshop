import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';
import { reserveOrderStock, restoreOrderStock, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { initiatePayStationPayment } from '@/lib/payments/paystation';
import { normalizePhone } from '@/lib/phone';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';

const checkoutSchema = z.object({
  address_id: z.string().uuid('Please select a shipping address.'),
  payment_method: z.enum(['cod', 'paystation']),
  customer_note: z.string().trim().max(1000).optional().or(z.literal('')),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive(),
  })).min(1, 'Your cart is empty.'),
});

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function POST(request) {
  try {
    // Strictly user-only checkout
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = checkoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const input = parsed.data;

    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');

    // Atomically validate address, compute authoritative prices/discounts from DB, reserve stock, create order
    const created = await withTransaction(async (client) => {
      const addrRes = await client.query(
        `SELECT * FROM user_addresses WHERE id = $1 AND user_id = $2 LIMIT 1`,
        [input.address_id, auth.user.id]
      );
      const addr = addrRes.rows[0];
      if (!addr) {
        const err = new Error('Selected shipping address was not found.');
        err.status = 404;
        throw err;
      }

      const branchRes = await client.query(
        `SELECT id FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC, created_at ASC LIMIT 1`
      );
      const branchId = branchRes.rows[0]?.id;
      if (!branchId) {
        const err = new Error('No active branch available to fulfill this order.');
        err.status = 400;
        throw err;
      }

      const statusRes = await client.query(`SELECT id FROM order_statuses WHERE code = 'pending' LIMIT 1`);
      const pendingStatusId = statusRes.rows[0]?.id;
      if (!pendingStatusId) throw new Error('Order status "pending" is not seeded.');

      // Merge duplicate variant IDs safely
      const qtyByVariant = new Map();
      for (const it of input.items) {
        qtyByVariant.set(it.variant_id, (qtyByVariant.get(it.variant_id) || 0) + Number(it.quantity));
      }

      let subtotal = 0;
      let totalDiscount = 0;
      const prepared = [];

      for (const [variantId, qty] of qtyByVariant.entries()) {
        const vRes = await client.query(
          `SELECT pv.id, pv.product_id, pv.name AS variant_name, pv.selling_price, pv.discount, pv.discount_type,
                  p.name AS product_name, p.status AS product_status, p.deleted_at AS product_deleted
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.id = $1 AND pv.deleted_at IS NULL AND pv.is_active = TRUE
           LIMIT 1`,
          [variantId]
        );
        const v = vRes.rows[0];
        if (!v || v.product_deleted || v.product_status !== 'active') {
          const err = new Error('One or more items in your cart are no longer available.');
          err.status = 409;
          throw err;
        }

        const unitPrice = Number(v.selling_price);
        const discVal = Number(v.discount || 0);
        const unitDiscount = v.discount_type === 'percentage'
          ? Number(((unitPrice * Math.min(discVal, 100)) / 100).toFixed(2))
          : Number(Math.min(discVal, unitPrice).toFixed(2));
        const grossLine = Number((unitPrice * qty).toFixed(2));
        const lineDiscount = Number((unitDiscount * qty).toFixed(2));
        const lineTotal = Math.max(Number((grossLine - lineDiscount).toFixed(2)), 0);

        subtotal = Number((subtotal + grossLine).toFixed(2));
        totalDiscount = Number((totalDiscount + lineDiscount).toFixed(2));
        prepared.push({ ...v, quantity: qty, unit_price: unitPrice, line_discount: lineDiscount, line_total: lineTotal });
      }

      // Standard flat delivery fee inside/outside Dhaka
      const isDhaka = String(addr.city || '').toLowerCase().includes('dhaka');
      const shippingCharge = isDhaka ? 60 : 120;
      const totalAmount = Math.max(Number((subtotal - totalDiscount + shippingCharge).toFixed(2)), 0);
      const orderNumber = makeCode('ORD');
      const paystationInvoice = input.payment_method === 'paystation' ? makeCode('PST') : null;

      const addrPhone = normalizePhone(addr.phone) || addr.phone;

      // Link or create customer record matched by phone / user_id
      const custRes = await client.query(
        `INSERT INTO customers (user_id, name, phone, total_orders)
         VALUES ($1, $2, $3, 1)
         ON CONFLICT (phone) DO UPDATE SET
           user_id = COALESCE(customers.user_id, EXCLUDED.user_id),
           name = EXCLUDED.name,
           total_orders = customers.total_orders + 1,
           updated_at = NOW()
         RETURNING id`,
        [auth.user.id, addr.recipient_name, addrPhone]
      );
      const customerId = custRes.rows[0]?.id || null;

      const addressSnapshot = {
        label: addr.label,
        recipient_name: addr.recipient_name,
        phone: addrPhone,
        address_line_1: addr.address_line_1,
        address_line_2: addr.address_line_2,
        city: addr.city,
        state: addr.state,
        postal_code: addr.postal_code,
        country: addr.country,
      };

      const oRes = await client.query(
        `INSERT INTO orders
           (order_number, invoice_number, channel, branch_id, user_id, customer_id, status_id,
            shipping_address_id, shipping_address_snapshot, customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
            subtotal, discount_amount, shipping_charge, total_amount, paid_amount,
            payment_method, payment_status, stock_state, paystation_invoice_number,
            delivery_method, customer_note, placed_at)
         VALUES ($1,$2,'online',$3,$4,$5,$6,$7,$8::jsonb,$9,$10,$11,$12,$13,$14,$15,0,$16,'unpaid','none',$17,'courier',$18,NOW())
         RETURNING id, order_number, branch_id, total_amount, stock_state, paystation_invoice_number`,
        [
          orderNumber, orderNumber, branchId, auth.user.id, customerId, pendingStatusId,
          addr.id, JSON.stringify(addressSnapshot), addr.recipient_name, addrPhone, auth.user.email || null,
          subtotal, totalDiscount, shippingCharge, totalAmount,
          input.payment_method, paystationInvoice, input.customer_note || null,
        ]
      );
      const order = oRes.rows[0];

      for (const pi of prepared) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, quantity, unit_price, discount_amount, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [order.id, pi.product_id, pi.id, pi.quantity, pi.unit_price, pi.line_discount, pi.line_total]
        );
      }

      // Reserve stock atomically for BOTH COD and pending PayStation orders
      const changedVariantIds = await reserveOrderStock(client, order, { id: auth.user.id, type: 'user' });

      await client.query(
        `INSERT INTO order_status_history (order_id, to_status_id, changed_by, changed_by_type, note)
         VALUES ($1,$2,$3,'user',$4)`,
        [order.id, pendingStatusId, auth.user.id, `Order placed via ${input.payment_method}`]
      );

      // For COD, clear user cart immediately inside the transaction
      if (input.payment_method === 'cod') {
        await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [auth.user.id]);
      }

      return { order, addr, addressSnapshot, totalAmount, shippingCharge, changedVariantIds, prepared };
    });

    // Live Socket.IO update + purge out-of-stock cart items
    await syncStockAndPurgeCarts(created.changedVariantIds, created.order.branch_id, `checkout:${input.payment_method}`);

    if (input.payment_method === 'paystation') {
      try {
        const init = await initiatePayStationPayment({
          invoiceNumber: created.order.paystation_invoice_number,
          amount: created.totalAmount,
          custName: created.addr.recipient_name,
          custPhone: normalizePhone(created.addr.phone) || created.addr.phone,
          custEmail: auth.user.email || 'customer@example.com',
          custAddress: `${created.addr.address_line_1}, ${created.addr.city}`,
          callbackUrl: `${siteUrl}/api/payments/paystation/callback`,
          reference: created.order.order_number,
          checkoutItems: created.prepared.map((p) => `${p.product_name} x${p.quantity}`).join(', '),
        });

        return NextResponse.json({
          ok: true,
          message: 'Redirecting to PayStation...',
          data: {
            order_id: created.order.id,
            order_number: created.order.order_number,
            payment_method: 'paystation',
            payment_url: init.payment_url,
          },
        }, { status: 201 });
      } catch (psErr) {
        // Release reserved stock if PayStation initiation fails or is unconfigured
        await withTransaction(async (client) => {
          const oRes = await client.query(`SELECT id, order_number, branch_id, stock_state FROM orders WHERE id = $1 FOR UPDATE`, [created.order.id]);
          if (oRes.rows[0]) {
            await restoreOrderStock(client, oRes.rows[0], { id: auth.user.id, type: 'system' }, 'PayStation initiation failed');
            const cancelSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'cancelled' LIMIT 1`);
            if (cancelSt.rows[0]) {
              await client.query(`UPDATE orders SET status_id = $1, cancelled_at = NOW(), cancellation_reason = $2, updated_at = NOW() WHERE id = $3`, [cancelSt.rows[0].id, psErr.message, created.order.id]);
            }
          }
        }).catch(() => {});
        await syncStockAndPurgeCarts(created.changedVariantIds, created.order.branch_id, 'paystation_init_failed');
        return NextResponse.json({ ok: false, code: psErr.code || 'PAYSTATION_ERROR', error: psErr.message }, { status: psErr.status || 502 });
      }
    }

    const notifyPhone = normalizePhone(created.addr?.phone || auth.user?.phone);
    if (notifyPhone && !/^0+$/.test(notifyPhone) && notifyPhone.length >= 10) {
      sendSms({
        phone: notifyPhone,
        message: `Thank you for your order at ${SITE_NAME}! Order: ${created.order.order_number}. Cash on Delivery. Total: BDT ${Number(created.totalAmount).toFixed(2)}.`,
        purpose: 'order_confirmation',
        clientRef: `cod-${created.order.order_number}`,
      }).catch((err) => console.error('[user/checkout:sms]', err?.message || err));
    }

    return NextResponse.json({
      ok: true,
      message: 'COD order placed successfully.',
      data: {
        order_id: created.order.id,
        order_number: created.order.order_number,
        payment_method: 'cod',
        total_amount: created.totalAmount,
      },
    }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/user/checkout:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
