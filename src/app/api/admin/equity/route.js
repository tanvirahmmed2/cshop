import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const [balances, branchBalances, shareholders, wallets, shares, investments, invTxns, withdrawals, profits, allocations] = await Promise.all([
      query(`SELECT id, code, name, account_type, currency, account_holder_name, account_number, bank_name, routing_number, opening_balance, current_balance, is_default, is_active, notes, updated_at FROM balances ORDER BY is_default DESC, name ASC`),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.balance_id, bal.name AS balance_name, bb.currency, bb.opening_balance, bb.current_balance, bb.is_active, bb.updated_at
             FROM branch_balances bb
             LEFT JOIN branches b ON b.id = bb.branch_id
             LEFT JOIN balances bal ON bal.id = bb.balance_id
             ORDER BY b.name ASC`),
      query(`SELECT id, shareholder_code, full_name, phone, email, joined_date, status FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT w.id, w.shareholder_id, sh.full_name AS shareholder_name, w.currency, w.total_invested, w.total_profit_earned, w.total_withdrawn, w.available_profit, w.current_balance
             FROM shareholder_wallets w
             LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
             ORDER BY sh.full_name ASC`),
      query(`SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name, s.percentage, s.certificate_number, s.issued_date, s.maturity_date
             FROM shares s
             LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
             ORDER BY s.created_at DESC LIMIT 100`),
      query(`SELECT i.id, i.investment_number, i.shareholder_id, sh.full_name AS shareholder_name, i.balance_id, i.amount, i.currency, i.payment_method, i.investment_date, i.notes
             FROM investments i
             LEFT JOIN shareholders sh ON sh.id = i.shareholder_id
             ORDER BY i.created_at DESC LIMIT 100`),
      query(`SELECT it.id, it.transaction_number, it.investment_id, it.shareholder_id, sh.full_name AS shareholder_name, it.balance_id, it.amount, it.balance_before, it.balance_after, it.currency, it.notes, it.transacted_at
             FROM investment_transactions it
             LEFT JOIN shareholders sh ON sh.id = it.shareholder_id
             ORDER BY it.transacted_at DESC LIMIT 100`),
      query(`SELECT w.id, w.withdrawal_number, w.shareholder_id, sh.full_name AS shareholder_name, w.branch_id, b.name AS branch_name, w.balance_id, w.branch_balance_id, w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status, w.requested_at
             FROM withdrawals w
             LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
             LEFT JOIN branches b ON b.id = w.branch_id
             ORDER BY w.requested_at DESC LIMIT 100`),
      query(`SELECT id, profit_code, branch_id, order_id, period_type, period_start, period_end, total_revenue, total_cost_of_goods, gross_profit, total_expenses, other_income, tax_amount, net_profit, distribution_status, distributed_amount, retained_amount, created_at FROM profits ORDER BY created_at DESC LIMIT 100`),
      query(`SELECT pa.id, pa.profit_id, p.profit_code, pa.shareholder_id, sh.full_name AS shareholder_name, pa.withdrawal_id, pa.ownership_percentage, pa.allocated_amount, pa.status, pa.allocated_at
             FROM profit_allocations pa
             LEFT JOIN profits p ON p.id = pa.profit_id
             LEFT JOIN shareholders sh ON sh.id = pa.shareholder_id
             ORDER BY pa.allocated_at DESC LIMIT 100`),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        balances: balances.rows,
        branch_balances: branchBalances.rows,
        shareholders: shareholders.rows,
        shareholder_wallets: wallets.rows,
        shares: shares.rows,
        investments: investments.rows,
        investment_transactions: invTxns.rows,
        withdrawals: withdrawals.rows,
        profits: profits.rows,
        profit_allocations: allocations.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/equity:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
