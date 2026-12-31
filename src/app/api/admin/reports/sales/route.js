import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;

    const [byChannel, recent] = await Promise.all([
      query(
        `SELECT COALESCE(o.channel, 'unknown') AS channel, COUNT(*)::int AS orders,
                COALESCE(SUM(o.total_amount),0) AS revenue, COALESCE(SUM(o.paid_amount),0) AS paid, COALESCE(SUM(o.due_amount),0) AS due
         FROM orders o
         WHERE o.deleted_at IS NULL
         GROUP BY o.channel ORDER BY revenue DESC`
      ),
      query(
        `SELECT o.id, o.order_number, o.channel, o.customer_name_snapshot,
                o.total_amount, o.paid_amount, o.due_amount, o.payment_status, o.placed_at
         FROM orders o
         WHERE o.deleted_at IS NULL ORDER BY o.placed_at DESC LIMIT 50`
      ),
    ]);
    return NextResponse.json({ ok: true, data: recent.rows, meta: { byChannel: byChannel.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
