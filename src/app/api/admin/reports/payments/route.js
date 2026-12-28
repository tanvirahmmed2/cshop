import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT p.id, p.payment_number, b.name AS branch_name, p.direction, p.reference_type,
              p.payment_method, p.amount, p.currency, p.status, p.paid_at
       FROM payments p LEFT JOIN branches b ON b.id = p.branch_id
       ORDER BY p.paid_at DESC LIMIT 100`
    );
    const inflow = res.rows.filter((r) => r.direction === 'inflow').reduce((s, r) => s + Number(r.amount || 0), 0);
    const outflow = res.rows.filter((r) => r.direction === 'outflow').reduce((s, r) => s + Number(r.amount || 0), 0);
    return NextResponse.json({ ok: true, data: res.rows, meta: { total_inflow: inflow, total_outflow: outflow } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
