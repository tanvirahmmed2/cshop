import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT pp.id, pp.payment_number AS expense_number, pp.purchase_id, pu.purchase_number,
              pp.branch_id, 'item_purchase' AS category, pu.purchase_number AS title,
              pp.amount, pp.currency, pp.paid_at::date AS expense_date, pp.payment_method, pp.status, pp.created_at
       FROM purchase_payments pp
       LEFT JOIN purchases pu ON pu.id = pp.purchase_id
       WHERE pp.branch_id = $1
       ORDER BY pp.paid_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
