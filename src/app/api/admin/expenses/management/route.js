import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const schema = z.object({
  supplier_id: z.string().uuid().nullable().optional(),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  expense_date: z.string().optional(),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT e.id, e.expense_number, e.category, e.title, e.description,
              e.amount, e.paid_amount, e.currency, e.expense_date, e.status, e.created_at
       FROM expenses e
       WHERE e.deleted_at IS NULL AND e.category = 'management'
       ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/expenses/management:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const expense = await withTransaction(async (client) => {
      const balRes = d.balance_id
        ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])
        : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
      const bal = balRes.rows[0] || null;
      if (!bal) {
        const err = new Error('No active balance account found to pay this expense.');
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }
      const before = Number(bal.current_balance);
      if (d.amount > before) {
        const err = new Error(`Insufficient balance. Available: ৳${before.toFixed(2)}, Required: ৳${d.amount.toFixed(2)}.`);
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, supplier_id, category, title, description, amount, paid_amount, expense_date, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,'management',$3,$4,$5,$5,COALESCE($6::date, CURRENT_DATE),'paid',$7,'admin',$7,'admin',NOW())
         RETURNING id, expense_number, category, title, amount, paid_amount, currency, expense_date, status, created_at`,
        [makeCode('EXP'), d.supplier_id || null, d.title, d.description || null, d.amount, d.expense_date || null, auth.admin.id]
      );
      const exp = eRes.rows[0];
      const payRes = await client.query(
        `INSERT INTO expense_payments (payment_number, expense_id, balance_id, payment_method, amount, status, paid_by, paid_by_type)
         VALUES ($1,$2,$3,$4,$5,'completed',$6,'admin') RETURNING id`,
        [makeCode('EPAY'), exp.id, bal.id, d.payment_method, d.amount, auth.admin.id]
      );
      const after = Number((before - d.amount).toFixed(2));
      await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
      await client.query(
        `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, balance_id, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,'debit',$5,$6,$7,$8,$9,'admin')`,
        [makeCode('ETXN'), exp.id, payRes.rows[0].id, bal.id, d.amount, before, after, exp.title, auth.admin.id]
      );
      return exp;
    });
    await logAdminActivity({ account: auth.admin, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, data: expense }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/admin/expenses/management:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
