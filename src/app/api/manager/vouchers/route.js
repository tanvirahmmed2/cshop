import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('orders.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT id, code, title, discount_type, discount_value, max_discount_amount, min_order_amount,
              usage_limit_total, used_count, channel, starts_at, expires_at, is_active
       FROM vouchers
       WHERE deleted_at IS NULL AND (branch_id = $1 OR branch_id IS NULL)
       ORDER BY created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
