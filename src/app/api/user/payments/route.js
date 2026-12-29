import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const whereSql = `(p.user_id = $1 OR p.customer_id IN (SELECT id FROM customers WHERE user_id = $1))`;
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM payments p WHERE ${whereSql}`, [auth.user.id]),
      query(
        `SELECT p.id, p.payment_number, p.direction, p.reference_type, p.order_id, o.order_number,
                p.payment_method, p.amount, p.currency, p.status, p.paid_at
         FROM payments p
         LEFT JOIN orders o ON o.id = p.order_id
         WHERE ${whereSql}
         ORDER BY p.paid_at DESC
         LIMIT $2 OFFSET $3`,
        [auth.user.id, limit, offset]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/payments:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
