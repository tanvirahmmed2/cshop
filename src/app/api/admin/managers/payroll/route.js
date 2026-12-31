import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  manager_id: z.string().uuid(),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  pay_month: z.coerce.number().int().min(1).max(12),
  pay_year: z.coerce.number().int().min(2000).max(2100),
  basic_salary: z.coerce.number().min(0),
  allowances: z.coerce.number().min(0).default(0),
  bonus: z.coerce.number().min(0).default(0),
  deductions: z.coerce.number().min(0).default(0),
  pay_now: z.boolean().default(false),
  payment_method: z.enum(['cash', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'check', 'other']).default('bank_transfer'),
  notes: z.string().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('payrolls.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const managerId = (searchParams.get('manager_id') || '').trim();
    const clauses = [`p.account_type = 'manager'`];
    const params = [];
    if (managerId) { params.push(managerId); clauses.push(`p.account_id = $${params.length}`); }

    const [rowsRes, mgrRes] = await Promise.all([
      query(
        `SELECT p.id, p.payroll_number, p.account_id AS manager_id, m.full_name AS manager_name,
                p.pay_month, p.pay_year,
                p.basic_salary, p.allowances, p.bonus, p.deductions, p.net_salary,
                p.paid_amount, p.due_amount, p.payment_status, p.paid_at, p.created_at
         FROM payrolls p
         LEFT JOIN managers m ON m.id = p.account_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY p.pay_year DESC, p.pay_month DESC, p.created_at DESC`,
        params
      ),
      query(`SELECT id, full_name, salary FROM managers WHERE deleted_at IS NULL ORDER BY full_name ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { managers: mgrRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/managers/payroll:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('payrolls.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const netSalary = Math.max(d.basic_salary + d.allowances + d.bonus - d.deductions, 0);

    const payroll = await withTransaction(async (client) => {
      let expenseId = null;
      let expensePaymentId = null;
      let balanceId = null;

      if (d.pay_now && netSalary > 0) {
        const label = `Manager salary ${d.pay_year}-${String(d.pay_month).padStart(2, '0')}`;
        const balRes = d.balance_id
          ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])
          : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
        const bal = balRes.rows[0] || null;
        if (!bal) {
          const err = new Error('No active balance account found to pay this salary.');
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        const before = Number(bal.current_balance);
        if (netSalary > before) {
          const err = new Error(`Insufficient balance. Available: ৳${before.toFixed(2)}, Required: ৳${netSalary.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        balanceId = bal.id;

        const expRes = await client.query(
          `INSERT INTO expenses (expense_number, category, title, amount, paid_amount, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
           VALUES ($1,'salary',$2,$3,$3,'paid',$4,'admin',$4,'admin',NOW()) RETURNING id`,
          [makeCode('EXP'), label, netSalary, auth.admin.id]
        );
        expenseId = expRes.rows[0].id;

        const payRes = await client.query(
          `INSERT INTO expense_payments (payment_number, expense_id, balance_id, payment_method, amount, status, paid_by, paid_by_type, notes)
           VALUES ($1,$2,$3,$4,$5,'completed',$6,'admin',$7) RETURNING id`,
          [makeCode('EPAY'), expenseId, balanceId, d.payment_method, netSalary, auth.admin.id, label]
        );
        expensePaymentId = payRes.rows[0].id;

        const after = Number((before - netSalary).toFixed(2));
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
        await client.query(
          `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, balance_id, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,'debit',$5,$6,$7,$8,$9,'admin')`,
          [makeCode('ETXN'), expenseId, expensePaymentId, bal.id, netSalary, before, after, label, auth.admin.id]
        );
      }

      const pRes = await client.query(
        `INSERT INTO payrolls
           (payroll_number, account_type, account_id, pay_month, pay_year,
            basic_salary, allowances, bonus, deductions, paid_amount, payment_status,
            expense_id, expense_payment_id, balance_id, paid_at, notes, created_by, created_by_type)
         VALUES ($1,'manager',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'admin')
         RETURNING id, payroll_number, account_id, pay_month, pay_year, net_salary, paid_amount, due_amount, payment_status, paid_at`,
        [
          makeCode('PAYR'), d.manager_id, d.pay_month, d.pay_year,
          d.basic_salary, d.allowances, d.bonus, d.deductions,
          d.pay_now ? netSalary : 0, d.pay_now ? 'paid' : 'unpaid',
          expenseId, expensePaymentId, balanceId, d.pay_now ? new Date() : null, d.notes || null, auth.admin.id,
        ]
      );
      return pRes.rows[0];
    });

    await logAdminActivity({ account: auth.admin, module: 'managers', action: 'create_payroll', entityType: 'payrolls', entityId: payroll.id, request });
    return NextResponse.json({ ok: true, message: d.pay_now ? 'Payroll created and salary paid.' : 'Payroll created.', data: payroll }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Payroll already exists for this manager and month.' }, { status: 409 });
    console.error('[api/admin/managers/payroll:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
