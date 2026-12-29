import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;

    const [orders, purchases, payments, expenses, stocks, withdrawals, balances] = await Promise.all([
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM orders WHERE deleted_at IS NULL`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM purchases WHERE deleted_at IS NULL`),
      query(`SELECT COALESCE(SUM(CASE WHEN direction='inflow' THEN amount ELSE 0 END),0) AS inflow, COALESCE(SUM(CASE WHEN direction='outflow' THEN amount ELSE 0 END),0) AS outflow FROM payments`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(amount),0) AS total FROM expenses WHERE deleted_at IS NULL`).catch(() => ({ rows: [{ count: 0, total: 0 }] })),
      query(`SELECT COUNT(*)::int AS sku_count, COALESCE(SUM(quantity),0)::int AS total_qty, COUNT(*) FILTER (WHERE (quantity - reserved_quantity) <= low_stock_threshold)::int AS low_stock FROM product_variant_stocks`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(amount),0) AS total FROM withdrawals`),
      query(`SELECT COALESCE(SUM(current_balance),0) AS total_balance FROM balances WHERE is_active = TRUE`),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        sales: orders.rows[0],
        purchases: purchases.rows[0],
        payments: payments.rows[0],
        expenses: expenses.rows[0],
        stocks: stocks.rows[0],
        withdrawals: withdrawals.rows[0],
        balance: balances.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/reports:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
