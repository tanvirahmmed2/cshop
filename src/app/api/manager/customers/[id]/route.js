import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const [custRes, ordersRes] = await Promise.all([
      query(`SELECT c.id, c.user_id, c.name, c.phone, c.total_orders, u.full_name AS user_name, u.email AS user_email, c.created_at FROM customers c LEFT JOIN users u ON u.id = c.user_id WHERE c.id = $1 LIMIT 1`, [id]),
      query(`SELECT o.id, o.order_number, o.channel, o.total_amount, o.paid_amount, o.payment_status, os.name AS status_name, o.placed_at FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE o.customer_id = $1 AND o.branch_id = $2 AND o.deleted_at IS NULL ORDER BY o.placed_at DESC LIMIT 25`, [id, branchId]),
    ]);
    if (!custRes.rows[0]) return NextResponse.json({ ok: false, error: 'Customer not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ...custRes.rows[0], orders: ordersRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
