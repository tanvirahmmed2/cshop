import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const schema = z.object({
  expense_group: z.enum(['management', 'item_purchase', 'salary_payment', 'utility', 'marketing', 'logistics', 'other']).default('management'),
  category_name: z.string().trim().max(120).optional().or(z.literal('')),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  expense_date: z.string().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const group = (new URL(request.url).searchParams.get('group') || '').trim();
    const clauses = ['e.deleted_at IS NULL', 'e.branch_id = $1'];
    const params = [branchId];
    if (group) { params.push(group); clauses.push(`e.expense_group = $${params.length}`); }
    const res = await query(
      `SELECT e.id, e.expense_number, e.branch_id, e.expense_group, e.category_name, e.title, e.description,
              e.amount, e.currency, e.expense_date, e.status, e.created_at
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
    const expense = await withTransaction(async (client) => {
      const balRes = await client.query(
        `SELECT id, name, account_type, currency, current_balance FROM balances WHERE branch_id = $1 AND is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`,
        [branchId]
      );
      const bal = balRes.rows[0] || null;
      const eRes = await client.query(
        `INSERT INTO expenses (expense_number, branch_id, expense_group, category_name, title, description, amount, expense_date, balance_id, status, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8::date, CURRENT_DATE),$9,'approved',$10,'manager') RETURNING *`,
        [makeCode('EXP'), branchId, d.expense_group, d.category_name || null, d.title, d.description || null, d.amount, d.expense_date || null, bal?.id || null, auth.manager.id]
      );
      if (bal) {
        const after = Number(bal.current_balance) - d.amount;
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
      }
      return eRes.rows[0];
    });
    await logManagerActivity({ account: auth.manager, module: 'expenses', action: 'create', entityType: 'expenses', entityId: expense.id, request });
    return NextResponse.json({ ok: true, data: expense }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
