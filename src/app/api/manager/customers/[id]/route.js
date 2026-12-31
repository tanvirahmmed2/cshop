import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { z } from 'zod';



const customerPatchSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  phone: z.string().trim().min(5).max(30).optional(),
  user_id: z.string().uuid().nullable().optional().or(z.literal('')),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const [custRes, ordersRes] = await Promise.all([
      query(`SELECT c.id, c.user_id, c.name, c.phone, c.total_orders, u.full_name AS user_name, u.email AS user_email, c.created_at, c.updated_at FROM customers c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = $1 LIMIT 1`, [id]),
      query(`SELECT o.id, o.order_number, o.channel, o.total_amount, o.paid_amount, o.payment_status, os.name AS status_name, o.placed_at FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE o.customer_id = $1 AND o.branch_id = $2 AND o.deleted_at IS NULL ORDER BY o.placed_at DESC LIMIT 25`, [id, branchId]),
    ]);
    if (!custRes.rows[0]) return NextResponse.json({ ok: false, error: 'Customer not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ...custRes.rows[0], orders: ordersRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = customerPatchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); }
    if (d.phone !== undefined) {
      const normPhone = normalizePhone(d.phone);
      if (!normPhone || normPhone.length < 5) return NextResponse.json({ ok: false, error: 'Valid phone is required.' }, { status: 422 });
      vals.push(normPhone);
      sets.push(`phone = $${vals.length}`);
    }
    if (d.user_id !== undefined) { vals.push(d.user_id || null); sets.push(`user_id = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);
    const res = await query(
      `UPDATE customers SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, user_id, name, phone, total_orders, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Customer not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'customers', action: 'update', entityType: 'customers', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Phone or user already linked.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`DELETE FROM customers WHERE id = $1`, [id]);
    await logManagerActivity({ account: auth.manager, module: 'customers', action: 'delete', entityType: 'customers', entityId: id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Customer is referenced by existing orders.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
