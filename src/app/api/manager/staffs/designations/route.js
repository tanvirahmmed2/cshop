import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, account_type, name, slug, department, description, base_salary, is_active, created_at
       FROM designations WHERE account_type = 'staff' AND deleted_at IS NULL ORDER BY name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
