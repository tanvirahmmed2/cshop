import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const VALID_CATEGORIES = ['general', 'management', 'salary', 'utility', 'rent', 'marketing', 'logistics', 'maintenance', 'tax', 'other'];

const itemSchema = z.object({
  item_name: z.string().trim().min(1, 'Item name is required.').max(200),
  amount: z.coerce.number().positive('Item amount must be greater than zero.'),
});

const schema = z.object({
  supplier_id: z.string().uuid().nullable().optional().or(z.literal('')),
  category: z.enum(VALID_CATEGORIES).default('general'),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  items: z.array(itemSchema).min(1, 'Add at least one expense item.').optional(),
  amount: z.coerce.number().positive().optional(),
  paid_amount: z.coerce.number().min(0).optional(),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  expense_date: z.string().optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const category = (new URL(request.url).searchParams.get('category') || '').trim();
    const clauses = ['e.deleted_at IS NULL'];
    const params = [];
    if (category && VALID_CATEGORIES.includes(category)) {
      params.push(category);
      clauses.push(`e.category = $${params.length}`);
    }
    const [rowsRes, balancesRes] = await Promise.all([
      query(
        `SELECT e.id, e.expense_number, e.supplier_id, s.company_name AS supplier_name,
                e.category, e.title, e.description, e.amount, e.paid_amount, e.currency, e.expense_date, e.status, e.created_at,
                COALESCE(
                  (SELECT json_agg(json_build_object('id', ei.id, 'item_name', ei.item_name, 'amount', ei.amount) ORDER BY ei.created_at ASC)
                   FROM expenses_items ei WHERE ei.expense_id = e.id),
                  '[]'::json
                ) AS items
         FROM expenses e
         LEFT JOIN suppliers s ON s.id = e.supplier_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`,
        params
      ),
      query(`SELECT id, code, name, account_type, currency, current_balance, is_default, is_manager_allowed FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
    ]);
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { balances: balancesRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/expenses:GET]', err.message);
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

    const expenseItems = Array.isArray(d.items) && d.items.length > 0
      ? d.items
      : d.amount
        ? [{ item_name: d.title, amount: Number(d.amount) }]
        : [];
    if (expenseItems.length === 0) {
      return NextResponse.json({ ok: false, error: 'At least one expense item with name and amount is required.' }, { status: 422 });
    }

    const totalAmount = Number(expenseItems.reduce((sum, it) => sum + Number(it.amount || 0), 0).toFixed(2));
    if (totalAmount <= 0) {
      return NextResponse.json({ ok: false, error: 'Total expense amount must be greater than zero.' }, { status: 422 });
    }

    const paid = d.paid_amount !== undefined ? Math.min(Number(d.paid_amount), totalAmount) : totalAmount;
    const status = paid >= totalAmount ? 'paid' : paid > 0 ? 'partially_paid' : 'approved';

    const expense = await withTransaction(async (client) => {
      // Admin can use ANY active balance account
      let targetBal = null;
      if (paid > 0) {
        const balRes = d.balance_id
          ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])
          : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
        targetBal = balRes.rows[0] || null;
        if (!targetBal) {
          const err = new Error('No active balance account found to pay this expense.');
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        const avail = Number(targetBal.current_balance || 0);
        if (paid > avail) {
          const err = new Error(`Insufficient balance. Available: ৳${avail.toFixed(2)}, Required: ৳${paid.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          err.available_balance = avail;
          throw err;
        }
      }

      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, supplier_id, category, title, description, amount, paid_amount, expense_date, status, created_by, created_by_type, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10,'admin',$10,'admin',NOW())
         RETURNING *`,
        [makeCode('EXP'), d.supplier_id || null, d.category, d.title, d.description || null, totalAmount, paid, d.expense_date || null, status, auth.admin.id]
      );
      const exp = eRes.rows[0];

      const insertedItems = [];
      for (const it of expenseItems) {
        const iRes = await client.query(
          `INSERT INTO expenses_items (expense_id, item_name, amount) VALUES ($1,$2,$3) RETURNING id, item_name, amount`,
          [exp.id, it.item_name, Number(it.amount)]
        );
        insertedItems.push(iRes.rows[0]);
      }

      if (paid > 0) {
        const payRes = await client.query(
          `INSERT INTO expense_payments (payment_number, expense_id, balance_id, payment_method, amount, status, paid_by, paid_by_type)
           VALUES ($1,$2,$3,$4,$5,'completed',$6,'admin') RETURNING id`,
          [makeCode('EPAY'), exp.id, targetBal.id, d.payment_method, paid, auth.admin.id]
        );
        const before = Number(targetBal.current_balance);
        const after = Number((before - paid).toFixed(2));
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetBal.id]);
        await client.query(
          `INSERT INTO expense_transactions (transaction_number, expense_id, expense_payment_id, balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,'debit',$5,$6,$7,$8,$9::jsonb,$10,'admin')`,
          [makeCode('ETXN'), exp.id, payRes.rows[0].id, targetBal.id, paid, before, after, exp.title, JSON.stringify({ expense_number: exp.expense_number, category: exp.category, items_count: insertedItems.length }), auth.admin.id]
        );
      }
      return { ...exp, items: insertedItems };
    });

    await logAdminActivity({ account: auth.admin, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, message: 'Expense recorded.', data: expense }, { status: 201 });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, available_balance: err.available_balance, error: err.message }, { status: err.status });
    }
    console.error('[api/admin/expenses:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Expense id required.' }, { status: 400 });
    await query(`UPDATE expenses SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
