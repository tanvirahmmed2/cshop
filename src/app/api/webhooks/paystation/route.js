import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/database/db';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';
import { recordOrderPayment, reserveOrderStock, restoreOrderStock, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { getPayStationConfig, validatePayStationOrderMatch, verifyPayStationTransaction } from '@/lib/payments/paystation';
import { normalizePhone } from '@/lib/phone';

const NON_CANCELLABLE_STATUSES = new Set(['confirmed', 'processing', 'packed', 'shipped', 'delivered', 'completed']);

export async function POST(request) {
  try {
    const cfg = getPayStationConfig();
    if (cfg.webhookSecret) {
      const token = (
        request.headers.get('x-paystation-secret') ||
        request.headers.get('x-webhook-secret') ||
        ''
      ).trim();
      if (token !== cfg.webhookSecret) {
        return NextResponse.json({ ok: false, error: 'Unauthorized webhook.' }, { status: 401 });
      }
    }

    const body = await request.json().catch(() => ({}));
    const invoiceNumber = String(body?.invoice_number || body?.data?.invoice_number || '').trim();
    if (!invoiceNumber) {
      return NextResponse.json({ ok: false, error: 'invoice_number required.' }, { status: 400 });
    }

    // Always re-verify with PayStation server-to-server (never trust raw webhook payload alone)
    const verification = await verifyPayStationTransaction({ invoiceNumber });
    let changedVariants = [];
    let branchId = null;
    let notifyPhone = null;
    let notifyOrderNumber = '';
    let notifyTotal = 0;

    const outcome = await withTransaction(async (client) => {
      const oRes = await client.query(
        `SELECT o.*, os.code AS status_code
         FROM orders o
         INNER JOIN order_statuses os ON os.id = o.status_id
         WHERE o.paystation_invoice_number = $1 AND o.deleted_at IS NULL
         FOR UPDATE OF o`,
        [invoiceNumber]
      );
      const order = oRes.rows[0];
      if (!order) return { found: false };
      branchId = order.branch_id;

      // Strong idempotency guard against webhook replays
      if (order.payment_status === 'paid') {
        return { found: true, duplicate: true };
      }

      if (verification.verified) {
        const match = validatePayStationOrderMatch(verification, order);
        if (!match.ok) {
          console.error('[paystation/webhook:mismatch]', { orderNumber: order.order_number, reason: match.reason });
          return { found: true, status: 'mismatch', error: match.reason };
        }

        notifyPhone = normalizePhone(order.customer_phone_snapshot || order.shipping_address_snapshot?.phone);
        notifyOrderNumber = order.order_number;
        notifyTotal = Number(order.total_amount || 0);

        const confirmedSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'confirmed' LIMIT 1`);
        // Keep stock RESERVED (physical stock deducted only on delivery/completion)
        if (order.stock_state === 'none') {
          changedVariants = await reserveOrderStock(client, order, { id: order.user_id, type: 'system' });
        }

        await recordOrderPayment(client, {
          order,
          amount: verification.amount,
          paymentMethod: 'paystation',
          provider: 'paystation',
          gatewayRef: verification.trx_id || invoiceNumber,
          gatewayResponse: verification.raw,
          actorId: order.user_id,
          actorType: 'system',
          description: `PayStation webhook payment ${order.order_number}`,
        });
        await client.query(
          `UPDATE orders
           SET status_id = COALESCE($1, status_id),
               payment_status = 'paid',
               paid_amount = total_amount,
               paystation_trx_id = COALESCE($2, paystation_trx_id),
               confirmed_at = COALESCE(confirmed_at, NOW()),
               updated_at = NOW()
           WHERE id = $3`,
          [confirmedSt.rows[0]?.id || null, verification.trx_id || null, order.id]
        );
        if (confirmedSt.rows[0]) {
          await client.query(
            `INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type, note)
             VALUES ($1,$2,$3,$4,'system','PayStation payment verified via webhook (stock reserved)')`,
            [order.id, order.status_id, confirmedSt.rows[0].id, order.user_id]
          );
        }
        if (order.user_id) {
          await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [order.user_id]);
        }
        return { found: true, status: 'confirmed' };
      }

      if (verification.isExplicitFailure && !NON_CANCELLABLE_STATUSES.has(order.status_code)) {
        const cancelSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'cancelled' LIMIT 1`);
        changedVariants = await restoreOrderStock(client, order, { id: order.user_id, type: 'system' }, 'PayStation webhook failed');
        await client.query(
          `UPDATE orders
           SET status_id = COALESCE($1, status_id),
               cancelled_at = NOW(),
               cancellation_reason = 'PayStation payment failed',
               updated_at = NOW()
           WHERE id = $2`,
          [cancelSt.rows[0]?.id || null, order.id]
        );
        return { found: true, status: 'cancelled' };
      }

      return { found: true, status: verification.status || 'pending' };
    });

    if (changedVariants.length > 0) {
      await syncStockAndPurgeCarts(changedVariants, branchId, 'paystation:webhook');
    }

    if (outcome?.status === 'confirmed' && notifyPhone && !/^0+$/.test(notifyPhone) && notifyPhone.length >= 10) {
      sendSms({
        phone: notifyPhone,
        message: `Thank you for your order at ${SITE_NAME}! Order: ${notifyOrderNumber}. Payment confirmed. Total: BDT ${notifyTotal.toFixed(2)}.`,
        purpose: 'order_confirmation',
        clientRef: `psw-${notifyOrderNumber}`,
      }).catch((err) => console.error('[paystation/webhook:sms]', err?.message || err));
    }

    return NextResponse.json({ ok: true, data: outcome });
  } catch (err) {
    console.error('[webhooks/paystation]', err.message);
    return NextResponse.json({ ok: false, error: 'Webhook processing failed.' }, { status: 500 });
  }
}
