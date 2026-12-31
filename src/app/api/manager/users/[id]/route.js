import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const [uRes, ordersRes] = await Promise.all([
      query(
        `SELECT u.id, u.full_name, u.email, u.phone, u.loyalty_points,
                COALESCE(ord.cnt, 0)::int AS total_orders,
                COALESCE(ord.spent, 0)::numeric(14,2) AS total_spent,
                u.is_active, u.last_login_at, u.created_at
         FROM users u
         LEFT JOIN LATERAL (
           SELECT COUNT(*)::int AS cnt, COALESCE(SUM(o.total_amount), 0) AS spent
           FROM orders o
           WHERE o.deleted_at IS NULL
             AND o.branch_id = $2
             AND (
               o.user_id = u.id
               OR o.customer_id IN (SELECT c.id FROM customers c WHERE c.user_id = u.id)
             )
         ) ord ON TRUE
         WHERE u.id = $1 AND u.deleted_at IS NULL LIMIT 1`,
        [id, branchId]
      ),
      query(
        `SELECT o.id, o.order_number, o.channel, o.total_amount, o.paid_amount, o.payment_status, os.name AS status_name, o.placed_at
         FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE (o.user_id = $1 OR o.customer_id IN (SELECT c.id FROM customers c WHERE c.user_id = $1))
           AND o.branch_id = $2 AND o.deleted_at IS NULL
         ORDER BY o.placed_at DESC LIMIT 25`,
        [id, branchId]
      ),
    ]);
    if (!uRes.rows[0]) return NextResponse.json({ ok: false, error: 'User not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ...uRes.rows[0], orders: ordersRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
