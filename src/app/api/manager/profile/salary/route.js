import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, payroll_number, pay_month, pay_year, basic_salary, allowances, bonus, deductions, net_salary, paid_amount, due_amount, payment_status, paid_at
       FROM payrolls WHERE account_type = 'manager' AND account_id = $1 ORDER BY pay_year DESC, pay_month DESC`,
      [auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
