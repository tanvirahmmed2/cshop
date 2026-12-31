import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/database/db';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';
import { recordOrderPayment, reserveOrderStock, restoreOrderStock, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { validatePayStationOrderMatch, verifyPayStationTransaction } from '@/lib/payments/paystation';
import { normalizePhone } from '@/lib/phone';

const NON_CANCELLABLE_STATUSES = new Set(['confirmed', 'processing', 'packed', 'shipped', 'delivered', 'completed']);

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
  const invoiceNumber = (searchParams.get('invoice_number') || '').trim();

  if (!invoiceNumber) {
    return NextResponse.redirect(`${siteUrl}/checkout?payment=missing_invoice`);
  }

  try {
    // Always verify server-to-server; never trust client query string `status`
    const verification = await verifyPayStationTransaction({ invoiceNumber });

    let changedVariants = [];
    let branchId = null;
    let userId = null;
    let orderNumber = '';
    let notifyPhone = null;
    let notifyTotal = 0;
    let confirmedNow = false;
    let mismatchError = null;

    await withTransaction(async (client) => {
      const oRes = await client.query(
        `SELECT o.*, os.code AS status_code
         FROM orders o
         INNER JOIN order_statuses os ON os.id = o.status_id
         WHERE o.paystation_invoice_number = $1 AND o.deleted_at IS NULL
         FOR UPDATE OF o`,
        [invoiceNumber]
      );
      const order = oRes.rows[0];
      if (!order) return;

      branchId = order.branch_id;
      userId = order.user_id;
      orderNumber = order.order_number;

      // Strong idempotency: already paid -> do not mutate or re-credit
      if (order.payment_status === 'paid') {
        confirmedNow = true;
        return;
      }

      if (verification.verified) {
        const match = validatePayStationOrderMatch(verification, order);
        if (!match.ok) {
          mismatchError = match.reason;
          console.error('[paystation/callback:mismatch]', { orderNumber, reason: match.reason });
          return;
        }

        notifyPhone = normalizePhone(order.customer_phone_snapshot || order.shipping_address_snapshot?.phone);
        notifyTotal = Number(order.total_amount || 0);
        confirmedNow = true;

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
          actorType: 'user',
          description: `PayStation payment for ${order.order_number}`,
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
             VALUES ($1,$2,$3,$4,'system','PayStation payment verified via callback (stock reserved)')`,
            [order.id, order.status_id, confirmedSt.rows[0].id, order.user_id]
          );
        }
        if (order.user_id) {
          await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [order.user_id]);
        }
      } else if (verification.isExplicitFailure && !NON_CANCELLABLE_STATUSES.has(order.status_code)) {
        // Only cancel on EXPLICIT terminal failure for pending orders (never on transient pending/error)
        const cancelSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'cancelled' LIMIT 1`);
        changedVariants = await restoreOrderStock(client, order, { id: order.user_id, type: 'system' }, 'PayStation payment failed/cancelled');
        await client.query(
          `UPDATE orders
           SET status_id = COALESCE($1, status_id),
               cancelled_at = NOW(),
               cancellation_reason = 'PayStation payment failed or cancelled',
               updated_at = NOW()
           WHERE id = $2`,
          [cancelSt.rows[0]?.id || null, order.id]
        );
      }
    });

    if (changedVariants.length > 0) {
      await syncStockAndPurgeCarts(changedVariants, branchId, 'paystation:callback');
    }

    if (mismatchError) {
      return NextResponse.redirect(`${siteUrl}/checkout?payment=mismatch&order=${encodeURIComponent(orderNumber)}`);
    }

    if (confirmedNow && notifyPhone && !/^0+$/.test(notifyPhone) && notifyPhone.length >= 10) {
      sendSms({
        phone: notifyPhone,
        message: `Thank you for your order at ${SITE_NAME}! Order: ${orderNumber}. Payment confirmed. Total: BDT ${notifyTotal.toFixed(2)}.`,
        purpose: 'order_confirmation',
        clientRef: `ps-${orderNumber}`,
      }).catch((err) => console.error('[paystation/callback:sms]', err?.message || err));
    }

    if (confirmedNow && userId) {
      return NextResponse.redirect(`${siteUrl}/user/${userId}/orders?payment=success&order=${encodeURIComponent(orderNumber)}`);
    }
    if (!verification.isExplicitFailure && userId) {
      return NextResponse.redirect(`${siteUrl}/user/${userId}/orders?payment=pending&order=${encodeURIComponent(orderNumber)}`);
    }
    return NextResponse.redirect(`${siteUrl}/checkout?payment=failed&order=${encodeURIComponent(orderNumber)}`);
  } catch (err) {
    console.error('[payments/paystation/callback]', err.message);
    return NextResponse.redirect(`${siteUrl}/checkout?payment=error`);
  }
}
