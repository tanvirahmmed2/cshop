import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT id, staff_id, actor_name, branch_id, module, action, entity_type, entity_id, description, ip_address::text AS ip_address, created_at
       FROM staff_activity_logs WHERE branch_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
