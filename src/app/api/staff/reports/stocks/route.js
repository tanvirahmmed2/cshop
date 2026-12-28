import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission, requireStaff, logStaffActivity } from '@/lib/middlewares/staff';
export async function GET() {
  try {
    const auth = await requireStaffPermission('reports.view');
    if (!auth.ok) return auth.response;
    const account = auth.staff;
    const clauses = [];
    const params = [];
    
    params.push(account.branch_id); clauses.push(`branch_id = $${params.length}`);
    const where = clauses.length ? 'WHERE ' + clauses.join(' AND ') : '';
    const res = await query(`SELECT COUNT(*)::int AS record_count FROM product_variant_stocks ${where}`, params);
    return NextResponse.json({ ok: true, data: { report: 'stocks', table: 'product_variant_stocks', ...res.rows[0] } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

