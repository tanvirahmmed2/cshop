import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const staff = auth.staff;

    const [profileRes, stockSummaryRes, stockAlertsRes, activityRes] = await Promise.all([
      query(
        `SELECT st.id, st.full_name, st.email, st.phone, st.username, st.designation,
                st.shift, st.joining_date, st.status, st.last_login_at, st.created_at,
                r.name AS role_name
         FROM staff st
         LEFT JOIN staff_roles r ON r.id = st.role_id
         WHERE st.id = $1 AND st.deleted_at IS NULL
         LIMIT 1`,
        [staff.id]
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_variants,
           COUNT(*) FILTER (WHERE s.available_quantity > s.low_stock_threshold)::int AS in_stock_count,
           COUNT(*) FILTER (WHERE s.available_quantity > 0 AND s.available_quantity <= s.low_stock_threshold)::int AS low_stock_count,
           COUNT(*) FILTER (WHERE s.available_quantity <= 0)::int AS out_of_stock_count,
           COALESCE(SUM(s.quantity), 0)::int AS total_units,
           COALESCE(SUM(s.available_quantity), 0)::int AS available_units,
           COALESCE(SUM(s.damaged_quantity), 0)::int AS damaged_units
         FROM product_variant_stocks s
         INNER JOIN product_variants pv ON pv.id = s.variant_id
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.deleted_at IS NULL
           AND p.deleted_at IS NULL`
      ),
      query(
        `SELECT pv.id AS variant_id, p.slug AS product_slug, p.name AS product_name,
                pv.name AS variant_name, pv.barcode, pv.selling_price,
                s.quantity, s.reserved_quantity, s.available_quantity, s.low_stock_threshold, s.rack_location
         FROM product_variant_stocks s
         INNER JOIN product_variants pv ON pv.id = s.variant_id
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.deleted_at IS NULL
           AND p.deleted_at IS NULL
         ORDER BY s.available_quantity ASC, p.name ASC
         LIMIT 10`
      ),
      query(
        `SELECT id, staff_id, actor_name, module, action, entity_type, entity_id, description,
                ip_address::text AS ip_address, created_at
         FROM staff_activity_logs
         ORDER BY created_at DESC
         LIMIT 15`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        profile: profileRes.rows[0] || {
          id: staff.id,
          full_name: staff.full_name,
          email: staff.email,
          phone: staff.phone,
          username: staff.username,
          designation: staff.designation,
          shift: staff.shift,
          status: staff.status,
          role_name: staff.role_name,
          joining_date: null,
          last_login_at: null,
        },
        stockSummary: stockSummaryRes.rows[0] || {
          total_variants: 0,
          in_stock_count: 0,
          low_stock_count: 0,
          out_of_stock_count: 0,
          total_units: 0,
          available_units: 0,
          damaged_units: 0,
        },
        stockAlerts: stockAlertsRes.rows,
        activityLogs: activityRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/staff:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
