import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  status_code: z.string().trim().min(2).max(40).optional(),
  payment_status: z.enum(['unpaid', 'partial', 'paid', 'partially_refunded', 'refunded']).optional(),
  tracking_number: z.string().trim().max(120).nullable().optional(),
  courier_name: z.string().trim().max(100).nullable().optional(),
  internal_note: z.string().trim().max(2000).nullable().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('orders.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;

    const [orderRes, itemsRes, paymentsRes, statusesRes] = await Promise.all([
      query(
        `SELECT o.id, o.order_number, o.invoice_number, o.channel, o.branch_id, b.name AS branch_name,
                o.customer_id, o.user_id, o.customer_name_snapshot, o.customer_phone_snapshot, o.customer_email_snapshot,
                o.shipping_address_snapshot, o.status_id, os.code AS status_code, os.name AS status_name,
                o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge, o.total_amount, o.paid_amount,
                o.due_amount, o.change_amount, o.payment_status, o.courier_name, o.tracking_number,
                o.customer_note, o.internal_note, o.placed_at, o.completed_at, o.created_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.id = $1 AND o.deleted_at IS NULL LIMIT 1`,
        [id]
      ),
      query(
        `SELECT oi.id, p.name AS product_name_snapshot, pv.name AS variant_name_snapshot, pv.barcode,
                oi.quantity, oi.unit_price, oi.discount_amount, oi.line_total
         FROM order_items oi
         LEFT JOIN products p ON p.id = oi.product_id
         LEFT JOIN product_variants pv ON pv.id = oi.variant_id
         WHERE oi.order_id = $1 ORDER BY oi.created_at ASC`,
        [id]
      ),
      query(
        `SELECT id, payment_number, payment_method, amount, direction, status, paid_at
         FROM payments WHERE order_id = $1 ORDER BY paid_at DESC`,
        [id]
      ),
      query(`SELECT id, code, name FROM order_statuses ORDER BY sort_order ASC`),
    ]);

    if (!orderRes.rows[0]) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });
    return NextResponse.json({
      ok: true,
      data: { ...orderRes.rows[0], items: itemsRes.rows, payments: paymentsRes.rows },
      meta: { statuses: statusesRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid order ID.' }, { status: 400 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const ex = await client.query(`SELECT id, status_id FROM orders WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [id]);
      if (!ex.rows[0]) return null;
      const sets = [];
      const vals = [];

      if (d.status_code) {
        const st = await client.query(`SELECT id FROM order_statuses WHERE code = $1 LIMIT 1`, [d.status_code]);
        if (!st.rows[0]) throw new Error(`Unknown order status: ${d.status_code}`);
        vals.push(st.rows[0].id); sets.push(`status_id = $${vals.length}`);
        await client.query(
          `INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type)
           VALUES ($1,$2,$3,$4,'admin')`,
          [id, ex.rows[0].status_id, st.rows[0].id, auth.admin.id]
        );
      }
      if (d.payment_status !== undefined) { vals.push(d.payment_status); sets.push(`payment_status = $${vals.length}`); }
      if (d.tracking_number !== undefined) { vals.push(d.tracking_number || null); sets.push(`tracking_number = $${vals.length}`); }
      if (d.courier_name !== undefined) { vals.push(d.courier_name || null); sets.push(`courier_name = $${vals.length}`); }
      if (d.internal_note !== undefined) { vals.push(d.internal_note || null); sets.push(`internal_note = $${vals.length}`); }
      if (!sets.length) return ex.rows[0];
      sets.push('updated_at = NOW()');
      vals.push(id);
      const r = await client.query(`UPDATE orders SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, order_number, status_id, payment_status`, vals);
      return r.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'orders', action: 'update', entityType: 'orders', entityId: id, request });
    return NextResponse.json({ ok: true, message: 'Order updated.', data: updated });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
