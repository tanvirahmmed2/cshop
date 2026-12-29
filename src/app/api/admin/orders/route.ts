import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('orders.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const channel = (searchParams.get('channel') || '').trim();
    const paymentStatus = (searchParams.get('payment_status') || '').trim();
    const branchId = (searchParams.get('branch_id') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['o.deleted_at IS NULL'];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(o.order_number ILIKE $${i} OR COALESCE(o.invoice_number,'') ILIKE $${i} OR COALESCE(o.customer_name_snapshot,'') ILIKE $${i} OR COALESCE(o.customer_phone_snapshot,'') ILIKE $${i})`);
    }
    if (status) { params.push(status); clauses.push(`os.code = $${params.length}`); }
    if (channel) { params.push(channel); clauses.push(`o.channel = $${params.length}`); }
    if (paymentStatus) { params.push(paymentStatus); clauses.push(`o.payment_status = $${params.length}`); }
    if (branchId) { params.push(branchId); clauses.push(`o.branch_id = $${params.length}`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes, statusesRes, branchesRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE ${whereSql}`, params),
      query(
        `SELECT o.id, o.order_number, o.invoice_number, o.channel, o.branch_id, b.name AS branch_name,
                o.customer_id, o.user_id, o.customer_name_snapshot, o.customer_phone_snapshot,
                os.code AS status_code, os.name AS status_name, os.color AS status_color,
                o.subtotal, o.discount_amount, o.tax_amount, o.total_amount, o.paid_amount, o.due_amount,
                o.payment_status, o.placed_at, o.created_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE ${whereSql}
         ORDER BY o.placed_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(`SELECT id, code, name, color FROM order_statuses ORDER BY sort_order ASC`),
      query(`SELECT id, name FROM branches WHERE deleted_at IS NULL ORDER BY name ASC`),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1),
        statuses: statusesRes.rows,
        branches: branchesRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/orders:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
