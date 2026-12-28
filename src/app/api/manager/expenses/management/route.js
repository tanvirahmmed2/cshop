import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const schema = z.object({
  category_name: z.string().trim().max(120).optional().or(z.literal('')),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  amount: z.coerce.number().positive(),
  expense_date: z.string().optional(),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT id, expense_number, branch_id, expense_group, category_name, title, description, amount, currency, expense_date, status, created_at
       FROM expenses WHERE deleted_at IS NULL AND branch_id = $1 AND expense_group = 'management'
       ORDER BY expense_date DESC, created_at DESC LIMIT 100`,
      [branchId]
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
    const res = await query(
      `INSERT INTO expenses (expense_number, branch_id, expense_group, category_name, title, description, amount, expense_date, status, created_by, created_by_type)
       VALUES ($1,$2,'management',$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),'pending',$8,'manager') RETURNING *`,
      [makeCode('EXP'), branchId, d.category_name || null, d.title, d.description || null, d.amount, d.expense_date || null, auth.manager.id]
    );
    await logManagerActivity({ account: auth.manager, module: 'expenses', action: 'create', entityType: 'expenses', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
