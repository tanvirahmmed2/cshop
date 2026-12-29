import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('orders.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const res = await query(
      `SELECT id, code, title, discount_type, discount_value, max_discount_amount, min_order_amount,
              channel, starts_at, expires_at, is_active
       FROM vouchers WHERE deleted_at IS NULL AND is_active = TRUE AND (branch_id = $1 OR branch_id IS NULL)
       ORDER BY created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
