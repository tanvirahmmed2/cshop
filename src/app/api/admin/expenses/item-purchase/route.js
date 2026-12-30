import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = (new URL(request.url).searchParams.get('branch_id') || '').trim();
    const clauses = ['pp.status IS NOT NULL'];
    const params = [];
    if (branchId) { params.push(branchId); clauses.push(`pp.branch_id = $${params.length}`); }
    const res = await query(
      `SELECT pp.id, pp.payment_number AS expense_number, pp.purchase_id, pu.purchase_number,
              pp.branch_id, b.name AS branch_name, s.company_name AS supplier_name,
              'item_purchase' AS category, pu.purchase_number AS title, pp.amount, pp.currency,
              pp.paid_at::date AS expense_date, pp.payment_method, pp.status, pp.created_at
       FROM purchase_payments pp
       LEFT JOIN purchases pu ON pu.id = pp.purchase_id
       LEFT JOIN branches b ON b.id = pp.branch_id
       LEFT JOIN suppliers s ON s.id = pp.supplier_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY pp.paid_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/expenses/item-purchase:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
