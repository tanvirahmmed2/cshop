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
    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || '').trim();

    const clauses = [
      'o.deleted_at IS NULL',
      `(o.user_id = $1 OR o.customer_id IN (SELECT id FROM customers WHERE user_id = $1))`,
    ];
    const params = [auth.user.id];

    if (status) { params.push(status); clauses.push(`os.code = $${params.length}`); }
    if (search) { params.push(`%${search}%`); clauses.push(`(o.order_number ILIKE $${params.length} OR COALESCE(o.invoice_number,'') ILIKE $${params.length})`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes, statusesRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM orders o LEFT JOIN order_statuses os ON os.id = o.status_id WHERE ${whereSql}`, params),
      query(
        `SELECT o.id, o.order_number, o.invoice_number, o.channel, b.name AS branch_name,
                os.code AS status_code, os.name AS status_name, os.color AS status_color,
                o.subtotal, o.discount_amount, o.tax_amount, o.shipping_charge, o.total_amount,
                o.paid_amount, o.due_amount, o.payment_status, o.courier_name, o.tracking_number, o.placed_at
         FROM orders o
         LEFT JOIN branches b ON b.id = o.branch_id
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE ${whereSql}
         ORDER BY o.placed_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(`SELECT code, name FROM order_statuses ORDER BY sort_order ASC`),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1), statuses: statusesRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/orders:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
