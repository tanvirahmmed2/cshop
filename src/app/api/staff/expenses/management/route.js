import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, expense_number, category, title, description, amount, paid_amount, currency, expense_date, status, created_at
       FROM expenses WHERE deleted_at IS NULL AND category = 'management' ORDER BY expense_date DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
