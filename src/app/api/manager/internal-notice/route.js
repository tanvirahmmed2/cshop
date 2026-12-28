import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    const res = await query(
      `SELECT id, title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, created_at
       FROM internal_notices
       WHERE deleted_at IS NULL
         AND target_audience IN ('all', 'manager', 'managers_and_staff')
         AND (target_branch_id IS NULL OR target_branch_id = $1)
       ORDER BY is_pinned DESC, created_at DESC LIMIT 100`,
      [branchId || null]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
