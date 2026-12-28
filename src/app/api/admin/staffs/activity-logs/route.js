import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const branchId = (searchParams.get('branch_id') || '').trim();
    const staffId = (searchParams.get('staff_id') || '').trim();
    const moduleFilter = (searchParams.get('module') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 30)) || 30));
    const offset = (page - 1) * limit;

    const clauses = [];
    const params = [];
    if (branchId) { params.push(branchId); clauses.push(`l.branch_id = $${params.length}`); }
    if (staffId) { params.push(staffId); clauses.push(`l.staff_id = $${params.length}`); }
    if (moduleFilter) { params.push(moduleFilter); clauses.push(`l.module = $${params.length}`); }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM staff_activity_logs l ${whereSql}`, params),
      query(
        `SELECT l.id, l.staff_id, l.actor_name, l.branch_id, b.name AS branch_name, l.module, l.action,
                l.entity_type, l.entity_id, l.description, l.ip_address::text AS ip_address, l.created_at
         FROM staff_activity_logs l
         LEFT JOIN branches b ON b.id = l.branch_id
         ${whereSql}
         ORDER BY l.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/staffs/activity-logs:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
