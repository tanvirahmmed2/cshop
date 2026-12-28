import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('reports.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    const [sales, purchases, payments, stocks] = await Promise.all([
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM orders WHERE branch_id = $1 AND deleted_at IS NULL`, [branchId]),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM purchases WHERE branch_id = $1 AND deleted_at IS NULL`, [branchId]),
      query(`SELECT COALESCE(SUM(CASE WHEN direction='inflow' THEN amount ELSE 0 END),0) AS inflow, COALESCE(SUM(CASE WHEN direction='outflow' THEN amount ELSE 0 END),0) AS outflow FROM payments WHERE branch_id = $1`, [branchId]),
      query(`SELECT COUNT(*)::int AS sku_count, COALESCE(SUM(quantity),0)::int AS total_qty FROM product_variant_stocks WHERE branch_id = $1`, [branchId]),
    ]);
    return NextResponse.json({ ok: true, data: { sales: sales.rows[0], purchases: purchases.rows[0], payments: payments.rows[0], stocks: stocks.rows[0] } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
