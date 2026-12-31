import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('issues.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, issue_number, source_panel, title, description, priority, status, response, responded_by_type, responded_at, created_at
       FROM issues WHERE deleted_at IS NULL AND source_panel = 'manager'
       ORDER BY created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
