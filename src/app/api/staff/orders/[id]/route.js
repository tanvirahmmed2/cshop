import { NextResponse } from 'next/server';
import { normalizePhone } from '@/lib/phone';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logStaffActivity, requireStaffPermission } from '@/lib/middlewares/staff';
import {
  createManualOrderRefund,
  deductOrderStock,
  recordOrderPayment,
  restoreOrderStock,
  syncStockAndPurgeCarts,
} from '@/lib/orders/lifecycle';
import { createPathaoOrder } from '@/lib/couriers/pathao';
import { createSteadfastOrder } from '@/lib/couriers/steadfast';

const patchSchema = z.object({
  action: z.enum(['update', 'confirm', 'deliver', 'return', 'cancel', 'dispatch_courier']).optional().default('update'),
  status_code: z.string().trim().min(2).max(40).optional(),
  payment_status: z.enum(['unpaid', 'partial', 'paid', 'partially_refunded', 'refunded']).optional(),
  courier: z.enum(['pathao', 'steadfast']).optional(),
  recipient_city: z.coerce.number().int().positive().optional(),
  recipient_zone: z.coerce.number().int().positive().optional(),
  recipient_area: z.coerce.number().int().positive().optional(),
  item_weight: z.coerce.number().positive().optional(),
  reason: z.string().trim().max(500).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireStaffPermission('orders.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const { id } = await params;

    const [orderRes, itemsRes, paymentsRes, statusesRes] = await Promise.all([
      query(
        `SELECT o.id, o.order_number, o.channel, b.name AS branch_name,
                b.phone AS branch_phone, b.email AS branch_email,
                NULLIF(CONCAT_WS(', ', NULLIF(b.address_line_1, ''), NULLIF(b.address_line_2, ''), NULLIF(b.city, ''), NULLIF(b.state, '')), '') AS branch_address,
                o.customer_name_snapshot, o.customer_phone_snapshot,
                o.shipping_address_snapshot, os.code AS status_code, os.name AS status_name,
                o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge,
                o.total_amount, o.paid_amount, o.change_amount, o.due_amount, o.payment_method, o.payment_status, o.stock_state,
                o.courier_provider, o.courier_name, o.courier_consignment_id, o.courier_tracking_code, o.courier_status,
                o.placed_at, o.shipped_at, o.delivered_at, o.completed_at, o.returned_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.id = $1 AND o.branch_id = $2 AND o.deleted_at IS NULL LIMIT 1`,
        [id, branchId]
      ),
      query(
        `SELECT oi.id, p.name AS product_name_snapshot, pv.name AS variant_name_snapshot, pv.barcode,
                oi.quantity, oi.unit_price, oi.discount_amount, oi.line_total
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
         LEFT JOIN product_variants pv ON pv.id = oi.variant_id
         WHERE oi.order_id = $1`,
        [id]
      ),
      query(`SELECT id, payment_number, payment_method, amount, direction, reference_type, status, paid_at FROM payments WHERE order_id = $1 ORDER BY paid_at DESC`, [id]),
      query(`SELECT id, code, name FROM order_statuses ORDER BY sort_order ASC`),
    ]);
    if (!orderRes.rows[0]) return NextResponse.json({ ok: false, error: 'Order not found in your branch.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ...orderRes.rows[0], items: itemsRes.rows, payments: paymentsRes.rows }, meta: { statuses: statusesRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireStaffPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const actor = { id: auth.staff.id, type: 'staff' };

    if (d.action === 'dispatch_courier') {
      if (!d.courier) return NextResponse.json({ ok: false, error: 'Courier provider required.' }, { status: 422 });
      const oRes = await query(
        `SELECT o.*, (SELECT COALESCE(SUM(oi.quantity), 1)::int FROM order_items oi WHERE oi.order_id = o.id) AS total_qty
         FROM orders o WHERE o.id = $1 AND o.branch_id = $2 AND o.deleted_at IS NULL LIMIT 1`,
        [id, branchId]
      );
      const order = oRes.rows[0];
      if (!order) return NextResponse.json({ ok: false, error: 'Order not found in your branch.' }, { status: 404 });
      if (order.courier_consignment_id) return NextResponse.json({ ok: false, error: `Already dispatched to ${order.courier_provider}.` }, { status: 409 });

      const addr = order.shipping_address_snapshot || {};
      const recipientAddress = [addr.address_line_1, addr.address_line_2, addr.state, addr.city].filter(Boolean).join(', ') || 'Bangladesh';
      const codAmount = order.payment_status === 'paid' ? 0 : Math.max(Number(order.total_amount) - Number(order.paid_amount || 0), 0);
      const dispatch = d.courier === 'pathao'
        ? await createPathaoOrder({
            merchantOrderId: order.order_number,
            recipientName: addr.recipient_name || order.customer_name_snapshot || 'Customer',
            recipientPhone: normalizePhone(addr.phone || order.customer_phone_snapshot) || '',
            recipientAddress,
            recipientCity: d.recipient_city || 1,
            recipientZone: d.recipient_zone || 1,
            recipientArea: d.recipient_area || null,
            itemQuantity: order.total_qty || 1,
            itemWeight: d.item_weight || 0.5,
            amountToCollect: codAmount,
            itemDescription: `Order ${order.order_number}`,
          })
        : await createSteadfastOrder({
            invoice: order.order_number,
            recipientName: addr.recipient_name || order.customer_name_snapshot || 'Customer',
            recipientPhone: normalizePhone(addr.phone || order.customer_phone_snapshot) || '',
            recipientAddress,
            codAmount,
          });

      const updated = await withTransaction(async (client) => {
        const shipSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'shipped' LIMIT 1`);
        const r = await client.query(
          `UPDATE orders SET status_id = COALESCE($1, status_id), delivery_method = 'courier', courier_provider = $2,
           courier_name = $3, courier_consignment_id = $4, courier_tracking_code = $5, tracking_number = $5,
           courier_status = $6, courier_response = $7::jsonb, shipped_at = NOW(), confirmed_at = COALESCE(confirmed_at, NOW()), updated_at = NOW()
           WHERE id = $8 RETURNING id, order_number, courier_provider, courier_consignment_id, courier_tracking_code`,
          [shipSt.rows[0]?.id || null, dispatch.provider, dispatch.provider === 'pathao' ? 'Pathao' : 'Steadfast', dispatch.consignment_id, dispatch.tracking_code, dispatch.status, JSON.stringify(dispatch.raw), id]
        );
        return r.rows[0];
      });
      await logStaffActivity({ account: auth.staff, branchId, module: 'orders', action: 'dispatch', entityType: 'orders', entityId: id, request });
      return NextResponse.json({ ok: true, message: `Dispatched to ${dispatch.provider}.`, data: updated });
    }

    let changedVariants = [];
    const effectiveAction = d.action !== 'update'
      ? d.action
      : d.status_code === 'confirmed'
        ? 'confirm'
        : ['delivered', 'completed'].includes(d.status_code)
          ? 'deliver'
          : d.status_code === 'returned'
            ? 'return'
            : d.status_code === 'cancelled'
              ? 'cancel'
              : 'update';

    const updated = await withTransaction(async (client) => {
      const exRes = await client.query(`SELECT * FROM orders WHERE id = $1 AND branch_id = $2 AND deleted_at IS NULL FOR UPDATE`, [id, branchId]);
      const order = exRes.rows[0];
      if (!order) return null;

      if (effectiveAction === 'confirm') {
        const st = await client.query(`SELECT id FROM order_statuses WHERE code = 'confirmed' LIMIT 1`);
        await client.query(`UPDATE orders SET status_id = $1, confirmed_at = COALESCE(confirmed_at, NOW()), updated_at = NOW() WHERE id = $2`, [st.rows[0].id, id]);
        await client.query(`INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type) VALUES ($1,$2,$3,$4,'staff')`, [id, order.status_id, st.rows[0].id, actor.id]);
        return { id, order_number: order.order_number, status_code: 'confirmed' };
      }

      if (effectiveAction === 'deliver') {
        const st = await client.query(`SELECT id FROM order_statuses WHERE code = 'completed' LIMIT 1`);
        changedVariants = await deductOrderStock(client, order, actor);
        if (order.payment_status !== 'paid') {
          const due = Math.max(Number(order.total_amount) - Number(order.paid_amount || 0), 0);
          if (due > 0) {
            await recordOrderPayment(client, { order, amount: due, paymentMethod: order.payment_method || 'cod', provider: order.courier_provider || null, gatewayRef: `delivered-${order.id}`, actorId: actor.id, actorType: 'staff' });
          }
        }
        await client.query(`UPDATE orders SET status_id = $1, payment_status = 'paid', paid_amount = total_amount, delivered_at = COALESCE(delivered_at, NOW()), completed_at = COALESCE(completed_at, NOW()), updated_at = NOW() WHERE id = $2`, [st.rows[0].id, id]);
        return { id, order_number: order.order_number, status_code: 'completed', payment_status: 'paid' };
      }

      if (effectiveAction === 'return' || effectiveAction === 'cancel') {
        const targetCode = effectiveAction === 'return' ? 'returned' : 'cancelled';
        const st = await client.query(`SELECT id FROM order_statuses WHERE code = $1 LIMIT 1`, [targetCode]);
        const isPaid = order.payment_status === 'paid' || Number(order.paid_amount || 0) > 0;
        const refundRecord = isPaid
          ? await createManualOrderRefund(client, { order, reason: d.reason || `Order ${targetCode}`, actorId: actor.id, actorType: 'staff' })
          : null;
        changedVariants = await restoreOrderStock(client, order, actor, d.reason || `Order ${targetCode}`);
        const timeCol = targetCode === 'returned' ? 'returned_at = COALESCE(returned_at, NOW())' : 'cancelled_at = COALESCE(cancelled_at, NOW())';
        await client.query(`UPDATE orders SET status_id = $1, ${timeCol}, updated_at = NOW() WHERE id = $2`, [st.rows[0].id, id]);
        return { id, order_number: order.order_number, status_code: targetCode, payment_status: isPaid ? 'refund_pending' : 'unpaid', refund_number: refundRecord?.refund_number || null };
      }

      const sets = [];
      const vals = [];
      if (d.status_code) {
        const st = await client.query(`SELECT id FROM order_statuses WHERE code = $1 LIMIT 1`, [d.status_code]);
        if (!st.rows[0]) throw new Error('Invalid order status.');
        vals.push(st.rows[0].id); sets.push(`status_id = $${vals.length}`);
        await client.query(`INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type) VALUES ($1,$2,$3,$4,'staff')`, [id, order.status_id, st.rows[0].id, actor.id]);
      }
      if (d.payment_status) { vals.push(d.payment_status); sets.push(`payment_status = $${vals.length}`); }
      if (!sets.length) return order;
      sets.push('updated_at = NOW()');
      vals.push(id);
      const r = await client.query(`UPDATE orders SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, order_number, payment_status`, vals);
      return r.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Order not found in your branch.' }, { status: 404 });
    if (changedVariants.length > 0) await syncStockAndPurgeCarts(changedVariants, branchId, `staff:order:${effectiveAction}`);
    await logStaffActivity({ account: auth.staff, branchId, module: 'orders', action: effectiveAction, entityType: 'orders', entityId: id, request });
    return NextResponse.json({ ok: true, message: 'Order updated.', data: updated });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
