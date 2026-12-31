import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET(_request, { params }) {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, created_at
       FROM internal_notices
       WHERE id = $1 AND deleted_at IS NULL
         AND target_audience IN ('all', 'staff', 'managers_and_staff')
         AND (target_branch_id IS NULL OR target_branch_id = $2)
       LIMIT 1`,
      [id, auth.staff.branch_id || null]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Internal notice not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
