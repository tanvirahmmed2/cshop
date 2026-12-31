import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withTransaction } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';
import { reserveOrderStock, restoreOrderStock, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { initiatePayStationPayment } from '@/lib/payments/paystation';
import { normalizePhone } from '@/lib/phone';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';

const checkoutSchema = z.object({
  address_id: z.string().uuid('Please select a shipping address.'),
  payment_method: z.enum(['cod', 'paystation']),
  coupon_code: z.string().trim().max(60).optional().or(z.literal('')),
  customer_note: z.string().trim().max(1000).optional().or(z.literal('')),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive(),
  })).min(1, 'Your cart is empty.'),
});

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/**
 * Smart branch routing:
 * 1. Prefer an active branch where ALL ordered items have sufficient available stock (preferring is_main on ties).
 * 2. Otherwise pick the active branch with the MOST available matching items/units.
 */
async function pickBestBranch(client, prepared) {
  const brRes = await client.query(
    `SELECT id, name, is_main FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC, created_at ASC`
  );
  const branches = brRes.rows;
  if (branches.length === 0) return null;

  const variantIds = prepared.map((p) => p.id);
  const stockRes = await client.query(
    `SELECT branch_id, variant_id, GREATEST(quantity - reserved_quantity, 0)::int AS avail
     FROM product_variant_stocks
     WHERE branch_id = ANY($1::uuid[]) AND variant_id = ANY($2::uuid[])`,
    [branches.map((b) => b.id), variantIds]
  );

  const stockMap = new Map();
  for (const r of stockRes.rows) {
    stockMap.set(`${r.branch_id}:${r.variant_id}`, Number(r.avail || 0));
  }

  let bestAll = null;
  let bestPartial = null;

  for (const b of branches) {
    let hasAll = true;
    let coveredItems = 0;
    let matchedUnits = 0;

    for (const p of prepared) {
      const avail = stockMap.get(`${b.id}:${p.id}`) || 0;
      const needed = Number(p.quantity);
      if (avail >= needed) coveredItems += 1;
      else hasAll = false;
      matchedUnits += Math.min(avail, needed);
    }

    if (hasAll && !bestAll) {
      bestAll = b;
      break;
    }

    if (
      !bestPartial ||
      coveredItems > bestPartial.coveredItems ||
      (coveredItems === bestPartial.coveredItems && matchedUnits > bestPartial.matchedUnits)
    ) {
      bestPartial = { branch: b, coveredItems, matchedUnits };
    }
  }

  return bestAll ? bestAll.id : (bestPartial?.branch?.id || branches[0].id);
}

/**
 * Resolves authoritative delivery charge from `delivery_zones` using address district (city/state).
 * Never trusts any client-sent delivery charge.
 */
async function resolveDeliveryZone(client, addr) {
  const candidates = [addr.city, addr.state]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  for (const c of candidates) {
    const res = await client.query(
      `SELECT id, district_name, delivery_charge FROM delivery_zones
       WHERE is_active = TRUE AND LOWER(district_name) = LOWER($1)
       LIMIT 1`,
      [c]
    );
    if (res.rows[0]) return res.rows[0];
  }

  for (const c of candidates) {
    const res = await client.query(
      `SELECT id, district_name, delivery_charge FROM delivery_zones
       WHERE is_active = TRUE AND (LOWER($1) LIKE '%' || LOWER(district_name) || '%' OR LOWER(district_name) LIKE '%' || LOWER($1) || '%')
       ORDER BY LENGTH(district_name) DESC
       LIMIT 1`,
      [c]
    );
    if (res.rows[0]) return res.rows[0];
  }

  return { id: null, district_name: addr.city || 'Standard', delivery_charge: 120 };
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

      const statusRes = await client.query(`SELECT id FROM order_statuses WHERE code = 'pending' LIMIT 1`);
      const pendingStatusId = statusRes.rows[0]?.id;
      if (!pendingStatusId) throw new Error('Order status "pending" is not seeded.');

      const qtyByVariant = new Map();
      for (const it of input.items) {
        qtyByVariant.set(it.variant_id, (qtyByVariant.get(it.variant_id) || 0) + Number(it.quantity));
      }

      let subtotal = 0;
      let itemDiscount = 0;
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
        itemDiscount = Number((itemDiscount + lineDiscount).toFixed(2));
        prepared.push({ ...v, quantity: qty, unit_price: unitPrice, line_discount: lineDiscount, line_total: lineTotal });
      }

      // Smart fulfillment branch routing
      const branchId = await pickBestBranch(client, prepared);
      if (!branchId) {
        const err = new Error('No active branch available to fulfill this order.');
        err.status = 400;
        throw err;
      }

      // Authoritative delivery charge from delivery_zones
      const zone = await resolveDeliveryZone(client, addr);
      const shippingCharge = Number(zone.delivery_charge || 0);

      // Server-side promo code validation
      let voucher = null;
      let voucherDiscount = 0;
      const couponCode = String(input.coupon_code || '').trim().toUpperCase();
      const postItemSubtotal = Math.max(Number((subtotal - itemDiscount).toFixed(2)), 0);

      if (couponCode) {
        const vRes = await client.query(
          `SELECT * FROM vouchers WHERE UPPER(code) = $1 AND deleted_at IS NULL AND is_active = TRUE FOR UPDATE`,
          [couponCode]
        );
        voucher = vRes.rows[0];
        if (!voucher) {
          const err = new Error('Invalid or inactive promo code.');
          err.status = 400;
          throw err;
        }
        const now = Date.now();
        if (voucher.starts_at && new Date(voucher.starts_at).getTime() > now) {
          const err = new Error('This promo code is not active yet.');
          err.status = 400;
          throw err;
        }
        if (voucher.expires_at && new Date(voucher.expires_at).getTime() < now) {
          const err = new Error('This promo code has expired.');
          err.status = 400;
          throw err;
        }
        if (voucher.usage_limit_total && Number(voucher.used_count || 0) >= Number(voucher.usage_limit_total)) {
          const err = new Error('Promo code usage limit reached.');
          err.status = 400;
          throw err;
        }
        if (Number(voucher.min_order_amount || 0) > postItemSubtotal) {
          const err = new Error(`Minimum order of ৳${Number(voucher.min_order_amount).toFixed(0)} required for promo code ${voucher.code}.`);
          err.status = 400;
          throw err;
        }
        const myUses = Number((await client.query(
          `SELECT COUNT(*)::int AS cnt FROM voucher_usages WHERE voucher_id = $1 AND user_id = $2`,
          [voucher.id, auth.user.id]
        )).rows[0]?.cnt || 0);
        if (voucher.usage_limit_per_user && myUses >= Number(voucher.usage_limit_per_user)) {
          const err = new Error('You have already reached the usage limit for this promo code.');
          err.status = 400;
          throw err;
        }
        if (voucher.is_first_order_only) {
          const prevOrders = Number((await client.query(
            `SELECT COUNT(*)::int AS cnt FROM orders WHERE user_id = $1 AND deleted_at IS NULL`,
            [auth.user.id]
          )).rows[0]?.cnt || 0);
          if (prevOrders > 0) {
            const err = new Error('This promo code is valid for first orders only.');
            err.status = 400;
            throw err;
          }
        }
        voucherDiscount = voucher.discount_type === 'percentage'
          ? (postItemSubtotal * Math.min(Number(voucher.discount_value || 0), 100)) / 100
          : Number(voucher.discount_value || 0);
        if (voucher.max_discount_amount && Number(voucher.max_discount_amount) > 0) {
          voucherDiscount = Math.min(voucherDiscount, Number(voucher.max_discount_amount));
        }
        voucherDiscount = Number(Math.min(Math.max(voucherDiscount, 0), postItemSubtotal).toFixed(2));
      }

      const totalDiscount = Number((itemDiscount + voucherDiscount).toFixed(2));
      const totalAmount = Math.max(Number((subtotal - totalDiscount + shippingCharge).toFixed(2)), 0);
      const orderNumber = makeCode('ORD');
      const paystationInvoice = input.payment_method === 'paystation' ? makeCode('PST') : null;
      const addrPhone = normalizePhone(addr.phone) || addr.phone;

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
        delivery_zone: zone.district_name,
      };

      const oRes = await client.query(
        `INSERT INTO orders
           (order_number, invoice_number, channel, branch_id, delivery_zone_id, user_id, customer_id, status_id,
            shipping_address_id, shipping_address_snapshot, customer_name_snapshot, customer_phone_snapshot, customer_email_snapshot,
            subtotal, discount_amount, coupon_code, shipping_charge, total_amount, paid_amount,
            payment_method, payment_status, stock_state, paystation_invoice_number,
            delivery_method, customer_note, placed_at)
         VALUES ($1,$2,'online',$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14,$15,$16,$17,0,$18,'unpaid','none',$19,'courier',$20,NOW())
         RETURNING id, order_number, branch_id, delivery_zone_id, total_amount, stock_state, paystation_invoice_number`,
        [
          orderNumber, orderNumber, branchId, zone.id || null, auth.user.id, customerId, pendingStatusId,
          addr.id, JSON.stringify(addressSnapshot), addr.recipient_name, addrPhone, auth.user.email || null,
          subtotal, totalDiscount, voucher?.code || null, shippingCharge, totalAmount,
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

      if (voucher && voucherDiscount > 0) {
        await client.query(
          `INSERT INTO voucher_usages (voucher_id, order_id, user_id, customer_id, discount_applied)
           VALUES ($1,$2,$3,$4,$5)`,
          [voucher.id, order.id, auth.user.id, customerId, voucherDiscount]
        );
        await client.query(
          `UPDATE vouchers SET used_count = used_count + 1, updated_at = NOW() WHERE id = $1`,
          [voucher.id]
        );
      }

      // Reserve stock atomically for BOTH COD and pending PayStation orders
      const changedVariantIds = await reserveOrderStock(client, order, { id: auth.user.id, type: 'user' });

      await client.query(
        `INSERT INTO order_status_history (order_id, to_status_id, changed_by, changed_by_type, note)
         VALUES ($1,$2,$3,'user',$4)`,
        [order.id, pendingStatusId, auth.user.id, `Order placed via ${input.payment_method} (zone: ${zone.district_name})`]
      );

      if (input.payment_method === 'cod') {
        await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [auth.user.id]);
      }

      return { order, addr, totalAmount, shippingCharge, voucherDiscount, changedVariantIds, prepared };
    });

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
        shipping_charge: created.shippingCharge,
        voucher_discount: created.voucherDiscount,
      },
    }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/user/checkout:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
