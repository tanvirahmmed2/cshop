import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const manager = auth.manager;
    const branchId = manager.branch_id;
    if (!branchId) {
      return NextResponse.json({ ok: false, error: 'Branch assignment is required for manager dashboard.' }, { status: 403 });
    }

    const [profileRes, summaryRes, salesTrendRes, purchaseTrendRes, topSalesRes, stockOutRes] = await Promise.all([
      query(
        `SELECT m.id, m.employee_code, m.full_name, m.email, m.phone, m.username, m.designation,
                m.joining_date, m.status, m.last_login_at, m.created_at,
                r.name AS role_name, b.id AS branch_id, b.name AS branch_name, b.code AS branch_code
         FROM managers m
         LEFT JOIN manager_roles r ON r.id = m.role_id
         LEFT JOIN branches b ON b.id = m.branch_id
         WHERE m.id = $1 AND m.deleted_at IS NULL
         LIMIT 1`,
        [manager.id]
      ),
      query(
        `SELECT
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM orders WHERE branch_id = $1 AND deleted_at IS NULL AND placed_at::date = CURRENT_DATE) AS sales_today,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM orders WHERE branch_id = $1 AND deleted_at IS NULL AND date_trunc('month', placed_at) = date_trunc('month', NOW())) AS sales_month,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM orders WHERE branch_id = $1 AND deleted_at IS NULL) AS sales_total,
           (SELECT COUNT(*)::int FROM orders WHERE branch_id = $1 AND deleted_at IS NULL AND date_trunc('month', placed_at) = date_trunc('month', NOW())) AS orders_month,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM purchases WHERE branch_id = $1 AND deleted_at IS NULL AND date_trunc('month', purchase_date) = date_trunc('month', CURRENT_DATE)) AS purchases_month,
           (SELECT COALESCE(SUM(total_amount), 0)::numeric(16,2) FROM purchases WHERE branch_id = $1 AND deleted_at IS NULL) AS purchases_total,
           (SELECT COUNT(*)::int FROM purchases WHERE branch_id = $1 AND deleted_at IS NULL AND date_trunc('month', purchase_date) = date_trunc('month', CURRENT_DATE)) AS purchase_count_month`,
        [branchId]
      ),
      query(
        `SELECT to_char(d.day, 'YYYY-MM-DD') AS day_key,
                to_char(d.day, 'Dy') AS day_label,
                COALESCE(SUM(o.total_amount), 0)::numeric(16,2) AS sales
         FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, INTERVAL '1 day') AS d(day)
         LEFT JOIN orders o
           ON o.branch_id = $1
          AND o.deleted_at IS NULL
          AND o.placed_at::date = d.day::date
         GROUP BY d.day
         ORDER BY d.day ASC`,
        [branchId]
      ),
      query(
        `SELECT to_char(d.day, 'YYYY-MM-DD') AS day_key,
                COALESCE(SUM(p.total_amount), 0)::numeric(16,2) AS purchases
         FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, INTERVAL '1 day') AS d(day)
         LEFT JOIN purchases p
           ON p.branch_id = $1
          AND p.deleted_at IS NULL
          AND p.purchase_date = d.day::date
         GROUP BY d.day
         ORDER BY d.day ASC`,
        [branchId]
      ),
      query(
        `SELECT oi.product_id, p.slug AS product_slug, oi.product_name_snapshot AS product_name,
                oi.variant_name_snapshot AS variant_name, oi.sku_snapshot AS sku,
                SUM(oi.quantity)::int AS total_qty,
                SUM(oi.line_total)::numeric(16,2) AS total_revenue
         FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         LEFT JOIN products p ON p.id = oi.product_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.branch_id = $1
           AND o.deleted_at IS NULL
           AND COALESCE(os.code, '') NOT IN ('cancelled', 'returned', 'refunded')
         GROUP BY oi.product_id, p.slug, oi.product_name_snapshot, oi.variant_name_snapshot, oi.sku_snapshot
         ORDER BY total_qty DESC, total_revenue DESC
         LIMIT 8`,
        [branchId]
      ),
      query(
        `SELECT pv.id AS variant_id, p.slug AS product_slug, p.name AS product_name,
                pv.name AS variant_name, pv.sku, pv.selling_price,
                s.quantity, s.reserved_quantity, s.available_quantity, s.low_stock_threshold, s.rack_location
         FROM product_variant_stocks s
         INNER JOIN product_variants pv ON pv.id = s.variant_id
         INNER JOIN products p ON p.id = pv.product_id
         WHERE s.branch_id = $1
           AND pv.deleted_at IS NULL
           AND p.deleted_at IS NULL
           AND s.available_quantity <= s.low_stock_threshold
         ORDER BY s.available_quantity ASC, p.name ASC
         LIMIT 12`,
        [branchId]
      ),
    ]);

    const purchaseMap = new Map(purchaseTrendRes.rows.map((r) => [r.day_key, Number(r.purchases || 0)]));
    const dailyTrend = salesTrendRes.rows.map((r) => ({
      day_key: r.day_key,
      day_label: r.day_label,
      sales: Number(r.sales || 0),
      purchases: purchaseMap.get(r.day_key) || 0,
    }));

    const s = summaryRes.rows[0] || {};
    const salesMonth = Number(s.sales_month || 0);
    const purchasesMonth = Number(s.purchases_month || 0);

    return NextResponse.json({
      ok: true,
      data: {
        profile: profileRes.rows[0] || {
          id: manager.id,
          employee_code: manager.employee_code || null,
          full_name: manager.full_name,
          email: manager.email,
          phone: manager.phone,
          username: manager.username,
          designation: manager.designation,
          status: manager.status,
          role_name: manager.role_name,
          branch_id: manager.branch_id,
          branch_name: manager.branch_name,
          branch_code: manager.branch_code,
          joining_date: null,
          last_login_at: null,
        },
        summary: {
          sales_today: Number(s.sales_today || 0),
          sales_month: salesMonth,
          sales_total: Number(s.sales_total || 0),
          orders_month: Number(s.orders_month || 0),
          purchases_month: purchasesMonth,
          purchases_total: Number(s.purchases_total || 0),
          purchase_count_month: Number(s.purchase_count_month || 0),
          net_month: salesMonth - purchasesMonth,
        },
        dailyTrend,
        topSales: topSalesRes.rows,
        stockOutProducts: stockOutRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
