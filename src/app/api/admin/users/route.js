import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const activeParam = (searchParams.get('is_active') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['u.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(u.full_name ILIKE $${i} OR COALESCE(u.email,'') ILIKE $${i} OR COALESCE(u.phone,'') ILIKE $${i})`);
    }
    if (activeParam === 'true' || activeParam === 'false') {
      params.push(activeParam === 'true');
      clauses.push(`u.is_active = $${params.length}`);
    }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM users u WHERE ${whereSql}`, params),
      query(
        `SELECT u.id, u.full_name, u.email, u.phone, u.gender, u.loyalty_points,
                COALESCE(ord.cnt, 0)::int AS total_orders,
                COALESCE(ord.spent, 0)::numeric(14,2) AS total_spent,
                u.is_active, u.is_locked, u.last_login_at, u.created_at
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
         WHERE ${whereSql}
         ORDER BY u.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/users:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
