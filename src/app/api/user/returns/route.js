import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const type = (searchParams.get('type') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = [
      'r.deleted_at IS NULL',
      '(r.user_id = $1 OR r.customer_id IN (SELECT id FROM customers WHERE user_id = $1) OR o.user_id = $1)',
    ];
    const params = [auth.user.id];

    if (type === 'return' || type === 'exchange') {
      params.push(type);
      clauses.push(`COALESCE(r.request_type, 'return') = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`r.status = $${params.length}`);
    }

    const whereSql = clauses.join(' AND ');

    const [countRes, rowsRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total
         FROM order_returns r
         LEFT JOIN orders o ON o.id = r.order_id
         WHERE ${whereSql}`,
        params
      ),
      query(
        `SELECT r.id, r.return_number, r.order_id, o.order_number,
                COALESCE(r.request_type, 'return') AS request_type,
                r.status, r.reason, r.refund_method, r.refund_amount,
                r.exchange_total, r.price_difference, r.notes,
                r.reviewed_at, r.created_at,
                COALESCE(
                  (SELECT json_agg(json_build_object(
                    'id', ri.id,
                    'quantity', ri.quantity,
                    'refund_amount', ri.refund_amount,
                    'item_condition', ri.item_condition,
                    'reason', ri.reason,
                    'product_name', p.name,
                    'variant_name', pv.name,
                    'exchange_quantity', ri.exchange_quantity,
                    'exchange_line_total', ri.exchange_line_total,
                    'exchange_product_name', ep.name,
                    'exchange_variant_name', epv.name
                  ) ORDER BY ri.created_at ASC)
                  FROM order_return_items ri
                  LEFT JOIN product_variants pv ON pv.id = ri.variant_id
                  LEFT JOIN products p ON p.id = pv.product_id
                  LEFT JOIN product_variants epv ON epv.id = ri.exchange_variant_id
                  LEFT JOIN products ep ON ep.id = epv.product_id
                  WHERE ri.order_return_id = r.id),
                  '[]'::json
                ) AS items
         FROM order_returns r
         LEFT JOIN orders o ON o.id = r.order_id
         WHERE ${whereSql}
         ORDER BY r.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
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
    console.error('[api/user/returns:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
