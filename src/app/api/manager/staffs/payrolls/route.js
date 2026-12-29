import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT p.id, p.payroll_number, p.account_id, s.full_name AS staff_name, p.pay_month, p.pay_year,
              p.basic_salary, p.allowances, p.bonus, p.overtime_amount, p.deductions, p.net_salary,
              p.paid_amount, p.due_amount, p.payment_status, p.paid_at, p.created_at
       FROM payrolls p LEFT JOIN staff s ON s.id = p.account_id
       WHERE p.account_type = 'staff' AND p.branch_id = $1
       ORDER BY p.pay_year DESC, p.pay_month DESC, p.created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
