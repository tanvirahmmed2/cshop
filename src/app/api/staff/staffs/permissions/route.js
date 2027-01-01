import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const res = await query(
      `SELECT id, employee_code, full_name, status
       FROM staff
       WHERE id = $1 AND branch_id = $2 AND deleted_at IS NULL`,
      [auth.staff.id, branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows, meta: { page: 1, limit: 20, total: res.rows.length, totalPages: 1 } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/staff/staffs/permissions:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
