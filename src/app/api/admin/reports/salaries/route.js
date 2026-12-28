import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT p.id, p.payroll_number, p.account_type, p.account_id,
              COALESCE(m.full_name, s.full_name) AS employee_name,
              b.name AS branch_name, p.pay_month, p.pay_year, p.net_salary, p.paid_amount, p.due_amount, p.payment_status, p.paid_at, p.created_at
       FROM payrolls p
       LEFT JOIN branches b ON b.id = p.branch_id
       LEFT JOIN managers m ON p.account_type = 'manager' AND m.id = p.account_id
       LEFT JOIN staff s ON p.account_type = 'staff' AND s.id = p.account_id
       ORDER BY p.pay_year DESC, p.pay_month DESC, p.created_at DESC LIMIT 100`
    );
    const total = res.rows.reduce((sum, r) => sum + Number(r.net_salary || 0), 0);
    return NextResponse.json({ ok: true, data: res.rows, meta: { total_salary: total } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/reports/salaries:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
