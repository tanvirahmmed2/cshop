import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT w.id, w.withdrawal_number, sh.full_name AS shareholder_name, b.name AS branch_name,
              w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status, w.requested_at
       FROM withdrawals w
       LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
       LEFT JOIN branches b ON b.id = w.branch_id
       ORDER BY w.requested_at DESC LIMIT 100`
    );
    const total = res.rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
    return NextResponse.json({ ok: true, data: res.rows, meta: { total_amount: total } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
