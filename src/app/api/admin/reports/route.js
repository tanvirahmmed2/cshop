import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;

    const [orders, purchases, orderPayments, purchasePayments, expensePayments, expenses, stocks, withdrawals, balances, branchBalances] = await Promise.all([
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM orders WHERE deleted_at IS NULL`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(total_amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid, COALESCE(SUM(due_amount),0) AS due FROM purchases WHERE deleted_at IS NULL`),
      query(`SELECT COALESCE(SUM(CASE WHEN direction='inflow' THEN amount ELSE 0 END),0) AS inflow, COALESCE(SUM(CASE WHEN direction='outflow' THEN amount ELSE 0 END),0) AS outflow FROM payments`),
      query(`SELECT COALESCE(SUM(amount),0) AS total FROM purchase_payments WHERE status = 'completed'`),
      query(`SELECT COALESCE(SUM(amount),0) AS total FROM expense_payments WHERE status = 'completed'`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(amount),0) AS total, COALESCE(SUM(paid_amount),0) AS paid FROM expenses WHERE deleted_at IS NULL`),
      query(`SELECT COUNT(*)::int AS variant_count, COALESCE(SUM(quantity),0)::int AS total_qty, COUNT(*) FILTER (WHERE (quantity - reserved_quantity) <= low_stock_threshold)::int AS low_stock FROM product_variant_stocks`),
      query(`SELECT COUNT(*)::int AS count, COALESCE(SUM(amount),0) AS total FROM withdrawals`),
      query(`SELECT COALESCE(SUM(current_balance),0) AS central_balance FROM balances WHERE is_active = TRUE`),
      query(`SELECT COALESCE(SUM(current_balance),0) AS branch_balance FROM branch_balances WHERE is_active = TRUE`),
    ]);

    const central = Number(balances.rows[0]?.central_balance || 0);
    const branchTotal = Number(branchBalances.rows[0]?.branch_balance || 0);

    return NextResponse.json({
      ok: true,
      data: {
        sales: orders.rows[0],
        purchases: purchases.rows[0],
        payments: {
          inflow: Number(orderPayments.rows[0]?.inflow || 0),
          outflow: Number(orderPayments.rows[0]?.outflow || 0)
            + Number(purchasePayments.rows[0]?.total || 0)
            + Number(expensePayments.rows[0]?.total || 0),
          order_inflow: Number(orderPayments.rows[0]?.inflow || 0),
          order_refunds: Number(orderPayments.rows[0]?.outflow || 0),
          purchase_outflow: Number(purchasePayments.rows[0]?.total || 0),
          expense_outflow: Number(expensePayments.rows[0]?.total || 0),
        },
        expenses: expenses.rows[0],
        stocks: stocks.rows[0],
        withdrawals: withdrawals.rows[0],
        balance: {
          central_balance: central,
          branch_balance: branchTotal,
          total_balance: central + branchTotal,
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/reports:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
