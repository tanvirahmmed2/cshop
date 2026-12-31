import { NextResponse } from 'next/server';
import { withTransaction } from '@/lib/database/db';
import { deductOrderStock, recordOrderPayment, restoreOrderStock, reverseOrderPayment, syncStockAndPurgeCarts } from '@/lib/orders/lifecycle';
import { verifySteadfastWebhook } from '@/lib/couriers/steadfast';

export async function POST(request) {
  try {
    const auth = verifySteadfastWebhook(request);
    if (!auth.ok) {
      return NextResponse.json({ ok: false, error: 'Invalid Steadfast webhook token.' }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const consignmentId = String(body?.consignment_id || '').trim();
    const invoice = String(body?.invoice || '').trim();
    const status = String(body?.status || '').toLowerCase();

    if (!consignmentId && !invoice) {
      return NextResponse.json({ ok: false, error: 'consignment_id or invoice required.' }, { status: 400 });
    }

    let changedVariants = [];
    let branchId = null;

    const outcome = await withTransaction(async (client) => {
      const oRes = await client.query(
        `SELECT o.*, os.code AS status_code
         FROM orders o
         INNER JOIN order_statuses os ON os.id = o.status_id
         WHERE (o.courier_consignment_id = $1 OR o.order_number = $2) AND o.deleted_at IS NULL
         LIMIT 1 FOR UPDATE OF o`,
        [consignmentId || null, invoice || null]
      );
      const order = oRes.rows[0];
      if (!order) return { found: false };
      branchId = order.branch_id;

      await client.query(
        `UPDATE orders SET courier_status = $1, courier_response = COALESCE($2::jsonb, courier_response), updated_at = NOW() WHERE id = $3`,
        [status || order.courier_status, JSON.stringify(body), order.id]
      );

      if (status === 'delivered' || status === 'partial_delivered') {
        if (order.status_code === 'completed') return { found: true, duplicate: true };
        const compSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'completed' LIMIT 1`);
        changedVariants = await deductOrderStock(client, order, { id: null, type: 'system' });
        if (order.payment_status !== 'paid') {
          await recordOrderPayment(client, {
            order,
            amount: Number(order.total_amount) - Number(order.paid_amount || 0),
            paymentMethod: order.payment_method || 'cod',
            provider: 'steadfast',
            gatewayRef: `steadfast-delivered-${order.courier_consignment_id || order.id}`,
            gatewayResponse: body,
            actorType: 'system',
            description: `Steadfast COD delivered ${order.order_number}`,
          });
        }
        await client.query(
          `UPDATE orders SET status_id = COALESCE($1, status_id), payment_status = 'paid', paid_amount = total_amount, delivered_at = COALESCE(delivered_at, NOW()), completed_at = COALESCE(completed_at, NOW()), updated_at = NOW() WHERE id = $2`,
          [compSt.rows[0]?.id || null, order.id]
        );
        return { found: true, status: 'completed' };
      }

      if (status.includes('cancel') || status.includes('return')) {
        if (order.stock_state === 'restocked') return { found: true, duplicate: true };
        const retSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'returned' LIMIT 1`);
        await reverseOrderPayment(client, { order, reason: `Steadfast ${status}`, actorType: 'system' });
        changedVariants = await restoreOrderStock(client, order, { id: null, type: 'system' }, `Steadfast ${status}`);
        await client.query(
          `UPDATE orders SET status_id = COALESCE($1, status_id), returned_at = COALESCE(returned_at, NOW()), updated_at = NOW() WHERE id = $2`,
          [retSt.rows[0]?.id || null, order.id]
        );
        return { found: true, status: 'returned' };
      }

      return { found: true, status };
    });

    if (changedVariants.length > 0) {
      await syncStockAndPurgeCarts(changedVariants, branchId, 'courier:steadfast');
    }

    return NextResponse.json({ ok: true, data: outcome });
  } catch (err) {
    console.error('[webhooks/steadfast]', err.message);
    return NextResponse.json({ ok: false, error: 'Webhook processing failed.' }, { status: 500 });
  }
}
