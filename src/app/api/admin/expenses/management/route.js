import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const schema = z.object({
  branch_id: z.string().uuid().optional(),
  supplier_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  expense_date: z.string().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = (new URL(request.url).searchParams.get('branch_id') || '').trim();
    const clauses = ["e.deleted_at IS NULL", "e.category = 'management'"];
    const params = [];
    if (branchId) { params.push(branchId); clauses.push(`e.branch_id = $${params.length}`); }
    const res = await query(
      `SELECT e.id, e.expense_number, e.branch_id, b.name AS branch_name, e.category, e.title, e.description,
              e.amount, e.paid_amount, e.currency, e.expense_date, e.status, e.created_at
       FROM expenses e LEFT JOIN branches b ON b.id = e.branch_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`,
      params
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
    let branchId = d.branch_id || null;
    if (!branchId) {
      branchId = (await query(`SELECT id FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC LIMIT 1`)).rows[0]?.id || null;
    }
    if (!branchId) return NextResponse.json({ ok: false, error: 'A branch is required.' }, { status: 400 });

    const expense = await withTransaction(async (client) => {
      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, branch_id, supplier_id, category, title, description, amount, paid_amount, expense_date, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,'management',$4,$5,$6,$6,COALESCE($7::date, CURRENT_DATE),'paid',$8,'admin',$8,'admin',NOW())
         RETURNING id, expense_number, branch_id, category, title, amount, paid_amount, currency, expense_date, status, created_at`,
        [makeCode('EXP'), branchId, d.supplier_id || null, d.title, d.description || null, d.amount, d.expense_date || null, auth.admin.id]
      );
      const exp = eRes.rows[0];
      const bb = (await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [branchId])).rows[0] || null;
      const bal = !bb ? (await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`)).rows[0] || null : null;
      const payRes = await client.query(
        `INSERT INTO expense_payments (payment_number, expense_id, branch_id, balance_id, branch_balance_id, payment_method, amount, status, paid_by, paid_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'completed',$8,'admin') RETURNING id`,
        [makeCode('EPAY'), exp.id, branchId, bal?.id || null, bb?.id || null, d.payment_method, d.amount, auth.admin.id]
      );
      if (bb) {
        const before = Number(bb.current_balance);
        const after = before - d.amount;
        await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bb.id]);
        await client.query(
          `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, branch_id, branch_balance_id, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10,'admin')`,
          [makeCode('ETXN'), exp.id, payRes.rows[0].id, branchId, bb.id, d.amount, before, after, exp.title, auth.admin.id]
        );
      } else if (bal) {
        const before = Number(bal.current_balance);
        const after = before - d.amount;
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
        await client.query(
          `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, branch_id, balance_id, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10,'admin')`,
          [makeCode('ETXN'), exp.id, payRes.rows[0].id, branchId, bal.id, d.amount, before, after, exp.title, auth.admin.id]
        );
      }
      return exp;
    });
    await logAdminActivity({ account: auth.admin, branchId, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, data: expense }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/expenses/management:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
