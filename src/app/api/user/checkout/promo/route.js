import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const code = (sp.get('code') || '').trim().toUpperCase();
    const subtotal = Math.max(Number(sp.get('subtotal') || 0), 0);

    if (!code) {
      return NextResponse.json({ ok: false, error: 'Promo code is required.' }, { status: 400 });
    }

    const vRes = await query(
      `SELECT id, code, title, discount_type, discount_value, max_discount_amount,
              min_order_amount, usage_limit_total, usage_limit_per_user, used_count,
              is_first_order_only, starts_at, expires_at
       FROM vouchers
       WHERE UPPER(code) = $1 AND deleted_at IS NULL AND is_active = TRUE
       LIMIT 1`,
      [code]
    );
    const v = vRes.rows[0];
    if (!v) return NextResponse.json({ ok: false, error: 'Invalid or inactive promo code.' }, { status: 404 });

    const now = Date.now();
    if (v.starts_at && new Date(v.starts_at).getTime() > now) {
      return NextResponse.json({ ok: false, error: 'This promo code is not active yet.' }, { status: 400 });
    }
    if (v.expires_at && new Date(v.expires_at).getTime() < now) {
      return NextResponse.json({ ok: false, error: 'This promo code has expired.' }, { status: 400 });
    }
    if (v.usage_limit_total && Number(v.used_count || 0) >= Number(v.usage_limit_total)) {
      return NextResponse.json({ ok: false, error: 'Promo code usage limit has been reached.' }, { status: 400 });
    }
    if (Number(v.min_order_amount || 0) > subtotal) {
      return NextResponse.json({ ok: false, error: `Minimum order of ৳${Number(v.min_order_amount).toFixed(0)} required for this promo code.` }, { status: 400 });
    }

    const [myUsesRes, orderCountRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS cnt FROM voucher_usages WHERE voucher_id = $1 AND user_id = $2`, [v.id, auth.user.id]),
      query(`SELECT COUNT(*)::int AS cnt FROM orders WHERE user_id = $1 AND deleted_at IS NULL`, [auth.user.id]),
    ]);
    if (v.usage_limit_per_user && Number(myUsesRes.rows[0]?.cnt || 0) >= Number(v.usage_limit_per_user)) {
      return NextResponse.json({ ok: false, error: 'You have already used this promo code.' }, { status: 400 });
    }
    if (v.is_first_order_only && Number(orderCountRes.rows[0]?.cnt || 0) > 0) {
      return NextResponse.json({ ok: false, error: 'This promo code is valid for first orders only.' }, { status: 400 });
    }

    let discount = v.discount_type === 'percentage'
      ? (subtotal * Math.min(Number(v.discount_value || 0), 100)) / 100
      : Number(v.discount_value || 0);
    if (v.max_discount_amount && Number(v.max_discount_amount) > 0) {
      discount = Math.min(discount, Number(v.max_discount_amount));
    }
    discount = Number(Math.min(Math.max(discount, 0), subtotal).toFixed(2));

    return NextResponse.json({
      ok: true,
      data: {
        id: v.id,
        code: v.code,
        title: v.title,
        discount_type: v.discount_type,
        discount_value: Number(v.discount_value),
        discount_amount: discount,
      },
    });
  } catch (err) {
    console.error('[api/user/checkout/promo:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
