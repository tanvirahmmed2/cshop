import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('payments.manage');
    if (!auth.ok) return auth.response;
    const manager = auth.manager;
    if (!manager.branch_id) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 400 });

    const { searchParams } = new URL(request.url);
    const direction = (searchParams.get('direction') || '').trim();
    const method = (searchParams.get('method') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;

    const clauses = ['p.branch_id = $1'];
    const params = [manager.branch_id];
    if (direction) { params.push(direction); clauses.push(`p.direction = $${params.length}`); }
    if (method) { params.push(method); clauses.push(`p.payment_method = $${params.length}`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, sumRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM payments p WHERE ${whereSql}`, params),
      query(`SELECT COALESCE(SUM(CASE WHEN direction='inflow' THEN amount ELSE 0 END),0) AS total_inflow, COALESCE(SUM(CASE WHEN direction='outflow' THEN amount ELSE 0 END),0) AS total_outflow FROM payments p WHERE ${whereSql}`, params),
      query(
        `SELECT p.id, p.payment_number, p.direction, p.reference_type, p.payment_method, p.amount, p.currency, p.status, p.paid_at
         FROM payments p WHERE ${whereSql} ORDER BY p.paid_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1), total_inflow: Number(sumRes.rows[0]?.total_inflow || 0), total_outflow: Number(sumRes.rows[0]?.total_outflow || 0) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
