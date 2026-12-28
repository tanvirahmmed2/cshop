import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('inventory.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const res = await query(
      `SELECT p.id, p.purchase_number, p.branch_id, s.company_name AS supplier_name, ps.name AS status_name,
              p.purchase_date, p.total_amount, p.paid_amount, p.due_amount, p.payment_status, p.created_at
       FROM purchases p
       LEFT JOIN suppliers s ON s.id = p.supplier_id
       LEFT JOIN purchase_statuses ps ON ps.id = p.status_id
       WHERE p.deleted_at IS NULL AND p.branch_id = $1
       ORDER BY p.purchase_date DESC, p.created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
