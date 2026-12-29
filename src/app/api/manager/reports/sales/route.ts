import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, order_number, channel, customer_name_snapshot, total_amount, paid_amount, due_amount, payment_status, placed_at
       FROM orders WHERE branch_id = $1 AND deleted_at IS NULL ORDER BY placed_at DESC LIMIT 100`,
      [auth.manager.branch_id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
