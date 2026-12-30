import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('payments.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const direction = (searchParams.get('direction') || '').trim();
    const method = (searchParams.get('method') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const refType = (searchParams.get('reference_type') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(p.payment_number ILIKE $${i} OR COALESCE(p.gateway_reference,'') ILIKE $${i} OR COALESCE(p.notes,'') ILIKE $${i})`);
    }
    if (direction) { params.push(direction); clauses.push(`p.direction = $${params.length}`); }
    if (method) { params.push(method); clauses.push(`p.payment_method = $${params.length}`); }
    if (status) { params.push(status); clauses.push(`p.status = $${params.length}`); }
    if (refType) { params.push(refType); clauses.push(`p.reference_type = $${params.length}`); }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [countRes, sumRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM payments p ${whereSql}`, params),
      query(
        `SELECT
           COALESCE(SUM(CASE WHEN p.direction = 'inflow' THEN p.amount ELSE 0 END), 0) AS total_inflow,
           COALESCE(SUM(CASE WHEN p.direction = 'outflow' THEN p.amount ELSE 0 END), 0) AS total_outflow
         FROM payments p ${whereSql}`,
        params
      ),
      query(
        `SELECT p.id, p.payment_number, p.branch_id, b.name AS branch_name, p.direction, p.reference_type,
                p.order_id, p.branch_balance_id, p.balance_id, p.payment_method, p.amount, p.currency, p.status,
                p.gateway_reference, p.received_or_paid_by_type, p.paid_at, p.notes, p.created_at
         FROM payments p
         LEFT JOIN branches b ON b.id = p.branch_id
         ${whereSql}
         ORDER BY p.paid_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1),
        total_inflow: Number(sumRes.rows[0]?.total_inflow || 0),
        total_outflow: Number(sumRes.rows[0]?.total_outflow || 0),
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/payments:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
