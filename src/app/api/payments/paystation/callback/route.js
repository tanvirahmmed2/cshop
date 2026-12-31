import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/database/db';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';
import { deductOrderStock, recordOrderPayment, restoreOrderStock, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { verifyPayStationTransaction } from '@/lib/payments/paystation';
import { normalizePhone } from '@/lib/phone';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');
  const invoiceNumber = (searchParams.get('invoice_number') || '').trim();
  const statusParam = (searchParams.get('status') || '').toLowerCase();

  if (!invoiceNumber) {
    return NextResponse.redirect(`${siteUrl}/checkout?payment=missing_invoice`);
  }

  try {
    const verification = await verifyPayStationTransaction({ invoiceNumber });
    const isSuccess = verification.verified || ['successful', 'success'].includes(statusParam) && verification.verified;

    let changedVariants = [];
    let branchId = null;
    let userId = null;
    let orderNumber = '';
    let notifyPhone = null;
    let notifyTotal = 0;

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

      // Idempotency: if already confirmed/paid, skip duplicate mutation
      if (order.payment_status === 'paid' && order.stock_state === 'deducted') {
        return;
      }

      if (isSuccess) {
        notifyPhone = normalizePhone(order.customer_phone_snapshot || order.shipping_address_snapshot?.phone);
        notifyTotal = Number(order.total_amount || 0);
        const confirmedSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'confirmed' LIMIT 1`);
        changedVariants = await deductOrderStock(client, order, { id: order.user_id, type: 'system' });
        await recordOrderPayment(client, {
          order,
          amount: verification.amount || order.total_amount,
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
             VALUES ($1,$2,$3,$4,'system','PayStation payment verified via callback')`,
            [order.id, order.status_id, confirmedSt.rows[0].id, order.user_id]
          );
        }
        if (order.user_id) {
          await client.query(`DELETE FROM cart_items WHERE user_id = $1`, [order.user_id]);
        }
      } else {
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

    if (isSuccess && notifyPhone && !/^0+$/.test(notifyPhone) && notifyPhone.length >= 10) {
      sendSms({
        phone: notifyPhone,
        message: `Thank you for your order at ${SITE_NAME}! Order: ${orderNumber}. Payment confirmed. Total: BDT ${notifyTotal.toFixed(2)}.`,
        purpose: 'order_confirmation',
        clientRef: `ps-${orderNumber}`,
      }).catch((err) => console.error('[paystation/callback:sms]', err?.message || err));
    }

    if (isSuccess && userId) {
      return NextResponse.redirect(`${siteUrl}/user/${userId}/orders?payment=success&order=${encodeURIComponent(orderNumber)}`);
    }
    return NextResponse.redirect(`${siteUrl}/checkout?payment=failed&order=${encodeURIComponent(orderNumber)}`);
  } catch (err) {
    console.error('[payments/paystation/callback]', err.message);
    return NextResponse.redirect(`${siteUrl}/checkout?payment=error`);
  }
}
