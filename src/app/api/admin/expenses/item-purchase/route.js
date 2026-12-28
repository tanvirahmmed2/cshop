import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const schema = z.object({
  branch_id: z.string().uuid().nullable().optional(),
  purchase_id: z.string().uuid().nullable().optional(),
  category_name: z.string().trim().max(120).optional().or(z.literal('')),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  expense_date: z.string().optional(),
  reference_no: z.string().trim().max(120).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = (new URL(request.url).searchParams.get('branch_id') || '').trim();
    const clauses = ["e.deleted_at IS NULL", "e.expense_group = 'item_purchase'"];
    const params = [];
    if (branchId) { params.push(branchId); clauses.push(`e.branch_id = $${params.length}`); }
    const res = await query(
      `SELECT e.id, e.expense_number, e.branch_id, b.name AS branch_name, e.purchase_id, e.expense_group, e.category_name,
              e.title, e.description, e.amount, e.currency, e.expense_date, e.reference_no, e.status, e.created_at
       FROM expenses e LEFT JOIN branches b ON b.id = e.branch_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY e.expense_date DESC, e.created_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/expenses/item-purchase:GET]', err.message);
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
      const balRes = await client.query(
        `SELECT id, name, account_type, currency, current_balance FROM balances
         WHERE (branch_id = $1 OR branch_id IS NULL) AND is_active = TRUE
         ORDER BY (branch_id = $1) DESC, is_default DESC LIMIT 1 FOR UPDATE`,
        [d.branch_id || null]
      );
      const bal = balRes.rows[0] || null;
      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, branch_id, purchase_id, expense_group, category_name, title, description, amount, expense_date, reference_no, balance_id, status, created_by, created_by_type)
         VALUES ($1,$2,$3,'item_purchase',$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,$10,'approved',$11,'admin')
         RETURNING id, expense_number, branch_id, purchase_id, expense_group, category_name, title, amount, currency, expense_date, status, created_at`,
        [makeCode('EXP'), d.branch_id || null, d.purchase_id || null, d.category_name || null, d.title, d.description || null, d.amount, d.expense_date || null, d.reference_no || null, bal?.id || null, auth.admin.id]
      );
      if (bal) {
        const after = Number(bal.current_balance) - d.amount;
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
        await client.query(
          `INSERT INTO balance_snapshots (balance_id, snapshot_code, snapshot_type, account_name, account_type, currency, balance_amount, reference_type, reference_id, captured_by, captured_by_type)
           VALUES ($1,$2,'purchase',$3,$4,$5,$6,'expenses',$7,$8,'admin')`,
          [bal.id, makeCode('SNAP'), bal.name, bal.account_type, bal.currency, after, eRes.rows[0].id, auth.admin.id]
        );
      }
      return eRes.rows[0];
    });
    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, data: expense }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/expenses/item-purchase:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
