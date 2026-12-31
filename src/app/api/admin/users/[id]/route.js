import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  is_active: z.boolean().optional(),
  is_locked: z.boolean().optional(),
  loyalty_points: z.coerce.number().min(0).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const [uRes, ordersRes] = await Promise.all([
      query(
        `SELECT u.id, u.full_name, u.email, u.phone, u.gender, u.date_of_birth, u.loyalty_points,
                COALESCE(ord.cnt, 0)::int AS total_orders,
                COALESCE(ord.spent, 0)::numeric(14,2) AS total_spent,
                u.is_active, u.is_locked, u.email_verified_at, u.phone_verified_at,
                u.last_login_at, u.last_login_ip::text AS last_login_ip, u.created_at, u.updated_at
         FROM users u
         LEFT JOIN LATERAL (
           SELECT COUNT(*)::int AS cnt, COALESCE(SUM(o.total_amount), 0) AS spent
           FROM orders o
           WHERE o.deleted_at IS NULL
             AND (
               o.user_id = u.id
               OR o.customer_id IN (SELECT c.id FROM customers c WHERE c.user_id = u.id)
             )
         ) ord ON TRUE
         WHERE u.id = $1 AND u.deleted_at IS NULL LIMIT 1`,
        [id]
      ),
      query(
        `SELECT o.id, o.order_number, o.channel, o.total_amount, o.paid_amount, o.payment_status, os.name AS status_name, o.placed_at
         FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE (o.user_id = $1 OR o.customer_id IN (SELECT c.id FROM customers c WHERE c.user_id = $1))
           AND o.deleted_at IS NULL
         ORDER BY o.placed_at DESC LIMIT 25`,
        [id]
      ),
    ]);
    if (!uRes.rows[0]) return NextResponse.json({ ok: false, error: 'User not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ...uRes.rows[0], orders: ordersRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/users/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(d)) {
      if (v !== undefined) {
        vals.push(k === 'phone' ? normalizePhone(v) : v);
        sets.push(`${k} = $${vals.length}`);
      }
    }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);
    const res = await query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, full_name, email, phone, loyalty_points, is_active, is_locked, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'User not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'users', action: 'update', entityType: 'users', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Phone or email already in use.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE users SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    await logAdminActivity({ account: auth.admin, module: 'users', action: 'delete', entityType: 'users', entityId: id });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
