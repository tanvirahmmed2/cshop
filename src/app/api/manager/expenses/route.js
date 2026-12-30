import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const VALID_CATEGORIES = ['general', 'management', 'salary', 'utility', 'rent', 'marketing', 'logistics', 'maintenance', 'tax', 'other'];

const schema = z.object({
  supplier_id: z.string().uuid().nullable().optional(),
  category: z.enum(VALID_CATEGORIES).default('management'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  paid_amount: z.coerce.number().min(0).optional(),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  expense_date: z.string().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const category = (new URL(request.url).searchParams.get('category') || '').trim();
    const clauses = ['e.deleted_at IS NULL', 'e.branch_id = $1'];
    const params = [branchId];
    if (category && VALID_CATEGORIES.includes(category)) { params.push(category); clauses.push(`e.category = $${params.length}`); }
    const res = await query(
      `SELECT e.id, e.expense_number, e.branch_id, e.supplier_id, e.category, e.title, e.description,
              e.amount, e.paid_amount, e.currency, e.expense_date, e.status, e.created_at
       FROM expenses e WHERE ${clauses.join(' AND ')} ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const paid = d.paid_amount !== undefined ? Math.min(d.paid_amount, d.amount) : d.amount;
    const status = paid >= d.amount ? 'paid' : paid > 0 ? 'partially_paid' : 'approved';

    const expense = await withTransaction(async (client) => {
      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, branch_id, supplier_id, category, title, description, amount, paid_amount, expense_date, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,$11,'manager',$11,'manager',NOW()) RETURNING *`,
        [makeCode('EXP'), branchId, d.supplier_id || null, d.category, d.title, d.description || null, d.amount, paid, d.expense_date || null, status, auth.manager.id]
      );
      const exp = eRes.rows[0];
      if (paid > 0) {
        const bb = (await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [branchId])).rows[0] || null;
        if (bb) {
          const payRes = await client.query(
            `INSERT INTO expense_payments (payment_number, expense_id, branch_id, branch_balance_id, payment_method, amount, status, paid_by, paid_by_type)
             VALUES ($1,$2,$3,$4,$5,$6,'completed',$7,'manager') RETURNING id`,
            [makeCode('EPAY'), exp.id, branchId, bb.id, d.payment_method, paid, auth.manager.id]
          );
          const before = Number(bb.current_balance);
          const after = before - paid;
          await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bb.id]);
          await client.query(
            `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, branch_id, branch_balance_id, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10,'manager')`,
            [makeCode('ETXN'), exp.id, payRes.rows[0].id, branchId, bb.id, paid, before, after, exp.title, auth.manager.id]
          );
        }
      }
      return exp;
    });
    await logManagerActivity({ account: auth.manager, branchId, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, data: expense }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
