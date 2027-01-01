import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, account_type, name, base_salary, is_active
       FROM designations
       WHERE account_type = 'staff' AND deleted_at IS NULL
       ORDER BY name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows, meta: { page: 1, limit: res.rows.length || 20, total: res.rows.length, totalPages: 1 } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/staff/staffs/designations:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
