import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission, requireManager, logManagerActivity } from '@/lib/middlewares/manager';
export async function GET() {
  try {
    const auth = await requireManagerPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT COUNT(*)::int AS record_count FROM expenses WHERE deleted_at IS NULL`);
    return NextResponse.json({ ok: true, data: { report: 'expenses', table: 'expenses', ...res.rows[0] } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

