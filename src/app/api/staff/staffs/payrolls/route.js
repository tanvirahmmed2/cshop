import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET(request) {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    // Staff can ONLY view their OWN payrolls (never other employees' salaries!)
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM payrolls WHERE account_type = 'staff' AND account_id = $1`, [auth.staff.id]),
      query(
        `SELECT id, payroll_number, pay_month, pay_year, basic_salary, allowances, bonus, deductions,
                net_salary, paid_amount, due_amount, payment_status, paid_at
         FROM payrolls
         WHERE account_type = 'staff' AND account_id = $1
         ORDER BY pay_year DESC, pay_month DESC
         LIMIT $2 OFFSET $3`,
        [auth.staff.id, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/staff/staffs/payrolls:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
