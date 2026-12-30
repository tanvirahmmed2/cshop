import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const VALID_CATEGORIES = ['general', 'management', 'salary', 'utility', 'rent', 'marketing', 'logistics', 'maintenance', 'tax', 'other'];

const schema = z.object({
  supplier_id: z.string().uuid().nullable().optional().or(z.literal('')),
  category: z.enum(VALID_CATEGORIES).default('management'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  paid_amount: z.coerce.number().min(0).optional(),
  account_target: z.enum(['branch', 'central']).default('branch'),
  branch_balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  expense_date: z.string().optional().or(z.literal('')),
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
    const [res, bbRes, balRes] = await Promise.all([
      query(
        `SELECT e.id, e.expense_number, e.branch_id, e.supplier_id, e.category, e.title, e.description,
                e.amount, e.paid_amount, e.currency, e.expense_date, e.status, e.created_at
         FROM expenses e WHERE ${clauses.join(' AND ')} ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`,
        params
      ),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.currency, bb.current_balance FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.branch_id = $1 AND bb.is_active = TRUE ORDER BY bb.currency ASC`, [branchId]),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
    ]);
    return NextResponse.json({
      ok: true,
      data: res.rows,
      meta: { branch_balances: bbRes.rows, balances: balRes.rows },
    });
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
      // STRICT BALANCE GUARD
      let targetBranchBal = null;
      let targetCentralBal = null;
      if (paid > 0) {
        if (d.account_target === 'central' && d.balance_id) {
          targetCentralBal = (await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])).rows[0] || null;
        } else {
          targetBranchBal = d.branch_balance_id
            ? (await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 AND branch_id = $2 AND is_active = TRUE FOR UPDATE`, [d.branch_balance_id, branchId])).rows[0] || null
            : (await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [branchId])).rows[0] || null;
        }
        const activeBal = targetBranchBal || targetCentralBal;
        if (!activeBal) {
          const err = new Error('No active balance account found for this branch.');
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        const avail = Number(activeBal.current_balance || 0);
        if (paid > avail) {
          const err = new Error(`Insufficient balance. Available: ৳${avail.toFixed(2)}, Required: ৳${paid.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          err.available_balance = avail;
          throw err;
        }
      }

      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, branch_id, supplier_id, category, title, description, amount, paid_amount, expense_date, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,COALESCE($9::date, CURRENT_DATE),$10,$11,'manager',$11,'manager',NOW()) RETURNING *`,
        [makeCode('EXP'), branchId, d.supplier_id || null, d.category, d.title, d.description || null, d.amount, paid, d.expense_date || null, status, auth.manager.id]
      );
      const exp = eRes.rows[0];
      if (paid > 0) {
        const payRes = await client.query(
          `INSERT INTO expense_payments (payment_number, expense_id, branch_id, balance_id, branch_balance_id, payment_method, amount, status, paid_by, paid_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'completed',$8,'manager') RETURNING id`,
          [makeCode('EPAY'), exp.id, branchId, targetCentralBal?.id || null, targetBranchBal?.id || null, d.payment_method, paid, auth.manager.id]
        );
        if (targetBranchBal) {
          const before = Number(targetBranchBal.current_balance);
          const after = Number((before - paid).toFixed(2));
          await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetBranchBal.id]);
          await client.query(
            `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, branch_id, branch_balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'manager')`,
            [makeCode('ETXN'), exp.id, payRes.rows[0].id, branchId, targetBranchBal.id, paid, before, after, exp.title, JSON.stringify({ expense_number: exp.expense_number, category: exp.category }), auth.manager.id]
          );
        } else {
          const before = Number(targetCentralBal.current_balance);
          const after = Number((before - paid).toFixed(2));
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetCentralBal.id]);
          await client.query(
            `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, branch_id, balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'manager')`,
            [makeCode('ETXN'), exp.id, payRes.rows[0].id, branchId, targetCentralBal.id, paid, before, after, exp.title, JSON.stringify({ expense_number: exp.expense_number, category: exp.category }), auth.manager.id]
          );
        }
      }
      return exp;
    });

    await logManagerActivity({ account: auth.manager, branchId, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, message: 'Expense recorded.', data: expense }, { status: 201 });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, available_balance: err.available_balance, error: err.message }, { status: err.status });
    }
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
