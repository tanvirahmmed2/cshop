import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('orders.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const courierStatus = (searchParams.get('courier_status') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = [`o.deleted_at IS NULL`, `o.courier_provider = 'steadfast'`, `o.branch_id = $1`];
    const params = [branchId];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(o.order_number ILIKE $${i} OR COALESCE(o.courier_consignment_id,'') ILIKE $${i} OR COALESCE(o.courier_tracking_code,'') ILIKE $${i} OR COALESCE(o.customer_name_snapshot,'') ILIKE $${i} OR COALESCE(o.customer_phone_snapshot,'') ILIKE $${i})`);
    }
    if (courierStatus) {
      params.push(courierStatus);
      clauses.push(`COALESCE(o.courier_status, '') = $${params.length}`);
    }
    const whereSql = clauses.join(' AND ');

    const [statsRes, countRes, rowsRes, statusesRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE os.code = 'completed')::int AS delivered,
                COUNT(*) FILTER (WHERE os.code = 'returned')::int AS returned,
                COUNT(*) FILTER (WHERE os.code NOT IN ('completed','returned','cancelled'))::int AS in_transit,
                COALESCE(SUM(CASE WHEN o.payment_status <> 'paid' THEN o.due_amount ELSE 0 END), 0) AS total_cod
         FROM orders o
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.deleted_at IS NULL AND o.courier_provider = 'steadfast' AND o.branch_id = $1`,
        [branchId]
      ),
      query(`SELECT COUNT(*)::int AS total FROM orders o WHERE ${whereSql}`, params),
      query(
        `SELECT o.id, o.order_number, o.customer_name_snapshot, o.customer_phone_snapshot,
                o.courier_consignment_id, o.courier_tracking_code, o.courier_status,
                o.total_amount, o.paid_amount, o.due_amount, o.payment_status,
                os.code AS status_code, os.name AS status_name, o.shipped_at, o.delivered_at, o.placed_at
         FROM orders o
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE ${whereSql}
         ORDER BY COALESCE(o.shipped_at, o.placed_at) DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(
        `SELECT DISTINCT courier_status FROM orders WHERE deleted_at IS NULL AND courier_provider = 'steadfast' AND branch_id = $1 AND courier_status IS NOT NULL ORDER BY courier_status ASC`,
        [branchId]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
        stats: statsRes.rows[0] || { total: 0, delivered: 0, returned: 0, in_transit: 0, total_cod: 0 },
        statuses: statusesRes.rows.map((r) => r.courier_status),
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/steadfast:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
