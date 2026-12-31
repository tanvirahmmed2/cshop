import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdmin } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const admin = auth.admin;

    const [profileRes, statsRes] = await Promise.all([
      query(
        `SELECT a.id, a.full_name, a.email, a.phone, a.designation,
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
           (SELECT COUNT(*)::int FROM product_variants pv INNER JOIN products p ON p.id = pv.product_id WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL) AS total_items,
           (SELECT COUNT(*)::int FROM products WHERE deleted_at IS NULL) AS total_products,
           (SELECT COUNT(*)::int FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE o.deleted_at IS NULL AND os.code IN ('pending','confirmed','processing','packed')) AS pending_orders,
           (SELECT COALESCE(SUM(o.total_amount), 0)::numeric(16,2) FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE o.deleted_at IS NULL AND os.code NOT IN ('cancelled','returned','refunded') AND o.placed_at::date = CURRENT_DATE) AS today_sale,
           (SELECT COALESCE(SUM(current_balance), 0)::numeric(16,2) FROM balances WHERE is_active = TRUE) AS total_cash_balance,
           (SELECT COALESCE(SUM(GREATEST(s.quantity, 0) * COALESCE(pv.cost_price, 0)), 0)::numeric(16,2)
            FROM product_variant_stocks s
            INNER JOIN product_variants pv ON pv.id = s.variant_id
            INNER JOIN products p ON p.id = pv.product_id
            WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL) AS total_stock_price`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        profile: profileRes.rows[0] || {
          id: admin.id,
          full_name: admin.full_name,
          email: admin.email,
          phone: admin.phone,
          designation: admin.designation,
          is_super_admin: admin.is_super_admin,
          status: admin.status,
          role_name: admin.role_name,
          role_slug: admin.role_slug,
          last_login_at: null,
          created_at: null,
        },
        stats: statsRes.rows[0] || {
          total_items: 0,
          total_products: 0,
          pending_orders: 0,
          today_sale: 0,
          total_cash_balance: 0,
          total_stock_price: 0,
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
