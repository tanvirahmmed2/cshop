import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const [res, usagesRes] = await Promise.all([
      query(
        `SELECT v.id, v.code, v.title, v.description, v.discount_type, v.discount_value,
                v.max_discount_amount, v.min_order_amount, v.usage_limit_per_user,
                v.is_first_order_only, v.channel, v.expires_at,
                (SELECT COUNT(*)::int FROM voucher_usages vu WHERE vu.voucher_id = v.id AND vu.user_id = $1) AS my_uses
         FROM vouchers v
         WHERE v.deleted_at IS NULL AND v.is_active = TRUE AND v.is_public = TRUE
           AND (v.expires_at IS NULL OR v.expires_at > NOW())
         ORDER BY v.created_at DESC`,
        [auth.user.id]
      ),
      query(
        `SELECT vu.id, vu.discount_applied, vu.used_at,
                v.code AS voucher_code, v.title AS voucher_title,
                o.id AS order_id, o.order_number
         FROM voucher_usages vu
         LEFT JOIN vouchers v ON v.id = vu.voucher_id
         LEFT JOIN orders o ON o.id = vu.order_id
         WHERE vu.user_id = $1 OR vu.customer_id IN (SELECT id FROM customers WHERE user_id = $1)
         ORDER BY vu.used_at DESC
         LIMIT 50`,
        [auth.user.id]
      ),
    ]);
    return NextResponse.json({ ok: true, data: res.rows, usage_history: usagesRes.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/vouchers:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
