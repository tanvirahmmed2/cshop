import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdmin } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const admin = auth.admin;

    const [profileRes, statsRes, latestOrdersRes, latestPaymentsRes] = await Promise.all([
      query(
        `SELECT a.id, a.employee_code, a.full_name, a.email, a.phone, a.username, a.designation,
                a.is_super_admin, a.status, a.last_login_at, a.created_at,
                r.name AS role_name, r.slug AS role_slug
         FROM admins a
         LEFT JOIN admin_roles r ON r.id = a.role_id
         WHERE a.id = $1 AND a.deleted_at IS NULL
         LIMIT 1`,
        [admin.id]
      ),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM orders WHERE deleted_at IS NULL) AS total_orders,
           (SELECT COUNT(*)::int FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE o.deleted_at IS NULL AND os.code IN ('pending','confirmed','processing','packed')) AS pending_orders,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM orders WHERE deleted_at IS NULL AND placed_at::date = CURRENT_DATE) AS today_sales,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM orders WHERE deleted_at IS NULL) AS total_sales,
           (SELECT COALESCE(SUM(amount), 0)::numeric(16,2) FROM payments WHERE direction = 'inflow' AND status = 'completed') AS total_inflow,
           (SELECT COUNT(*)::int FROM branches WHERE deleted_at IS NULL AND is_active = TRUE) AS total_branches`
      ),
      query(
        `SELECT o.id, o.order_number, o.channel, o.customer_name_snapshot, o.customer_phone_snapshot,
                b.name AS branch_name, os.name AS status_name, os.code AS status_code, os.color AS status_color,
                o.total_amount, o.paid_amount, o.due_amount, o.payment_status, o.placed_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.deleted_at IS NULL
         ORDER BY o.placed_at DESC
         LIMIT 10`
      ),
      query(
        `SELECT p.id, p.payment_number, p.direction, p.reference_type, p.payment_method,
                p.amount, p.currency, p.status, p.paid_at,
                b.name AS branch_name, o.order_number
         FROM payments p
         LEFT JOIN branches b ON b.id = p.branch_id
         LEFT JOIN orders o ON o.id = p.order_id
         ORDER BY p.paid_at DESC
         LIMIT 10`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        profile: profileRes.rows[0] || {
          id: admin.id,
          employee_code: admin.employee_code || null,
          full_name: admin.full_name,
          email: admin.email,
          phone: admin.phone,
          username: admin.username,
          designation: admin.designation,
          is_super_admin: admin.is_super_admin,
          status: admin.status,
          role_name: admin.role_name,
          role_slug: admin.role_slug,
          last_login_at: null,
          created_at: null,
        },
        stats: statsRes.rows[0] || {
          total_orders: 0,
          pending_orders: 0,
          today_sales: 0,
          total_sales: 0,
          total_inflow: 0,
          total_branches: 0,
        },
        latestOrders: latestOrdersRes.rows,
        latestPayments: latestPaymentsRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
