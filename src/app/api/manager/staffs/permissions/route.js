import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const staffId = (new URL(request.url).searchParams.get('staff_id') || '').trim();
    const [staffRes, permsRes] = await Promise.all([
      query(`SELECT id, full_name, email, role_id FROM staff WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      staffId
        ? query(
            `SELECT sp.permission_id, sp.effect, p.code, p.name FROM staff_permissions sp
             JOIN staff s ON s.id = sp.staff_id JOIN permissions p ON p.id = sp.permission_id
             WHERE sp.staff_id = $1`,
            [staffId]
          )
        : Promise.resolve({ rows: [] }),
    ]);
    return NextResponse.json({ ok: true, data: permsRes.rows, meta: { staffs: staffRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
