import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const res = await query(
      `SELECT s.id, s.branch_id, b.name AS branch_name, s.role_id, r.name AS role_name, s.employee_code,
              s.full_name, s.email, s.phone, s.designation, s.salary, s.shift, s.status, s.is_active, s.last_login_at, s.created_at
       FROM staff s
       LEFT JOIN branches b ON b.id = s.branch_id
       LEFT JOIN staff_roles r ON r.id = s.role_id
       WHERE s.id = $1 AND s.branch_id = $2 AND s.deleted_at IS NULL LIMIT 1`,
      [id, branchId]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Staff member not found in your branch.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
