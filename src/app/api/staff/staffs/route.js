import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET(request) {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;
    const search = (searchParams.get('search') || '').trim();

    const clauses = ['deleted_at IS NULL', 'branch_id = $1'];
    const params = [branchId];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(COALESCE(full_name,'') ILIKE $${i} OR COALESCE(employee_code,'') ILIKE $${i})`);
    }
    const whereSql = clauses.join(' AND ');

    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM staff WHERE ${whereSql}`, params),
      query(
        `SELECT id, employee_code, full_name, status, created_at
         FROM staff
         WHERE ${whereSql}
         ORDER BY full_name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/staff/staffs:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
