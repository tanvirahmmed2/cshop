import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, created_at
       FROM internal_notices
       WHERE deleted_at IS NULL
         AND target_audience IN ('all', 'staff', 'managers_and_staff')
         AND (target_branch_id IS NULL OR target_branch_id = $1)
       ORDER BY is_pinned DESC, created_at DESC LIMIT 100`,
      [auth.staff.branch_id || null]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
