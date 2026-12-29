import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const res = await query(
      `SELECT t.id, t.ticket_number, t.branch_id, t.user_id, u.full_name AS user_name, t.category, t.subject,
              t.priority, t.status, t.response, t.responded_at, t.created_at
       FROM tickets t LEFT JOIN users u ON u.id = t.user_id
       WHERE t.deleted_at IS NULL AND (t.branch_id = $1 OR t.branch_id IS NULL)
       ORDER BY t.created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
