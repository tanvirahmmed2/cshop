import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';
export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const clauses = [];
    const params = [];
    clauses.push('deleted_at IS NULL');
    
    const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
    const res = await query(`SELECT COUNT(*)::int AS record_count FROM expenses ${where}`, params);
    return NextResponse.json({ ok: true, data: { report: 'expenses', table: 'expenses', ...res.rows[0] } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

