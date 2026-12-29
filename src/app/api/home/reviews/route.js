import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPage = Number(searchParams.get('page') || 1);
    const rawLimit = Number(searchParams.get('limit') || 12);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 60) : 12;
    const offset = (page - 1) * limit;
    const ratingRaw = searchParams.get('rating');

    const clauses = [`r.deleted_at IS NULL`];
    const params = [];
    if (ratingRaw && Number.isFinite(Number(ratingRaw))) {
      params.push(Number(ratingRaw));
      clauses.push(`r.rating = $${params.length}`);
    }
    const where = clauses.join(' AND ');

    const countRes = await query(`SELECT COUNT(*)::int AS total FROM reviews r WHERE ${where}`, params);
    const total = countRes.rows[0]?.total || 0;

    params.push(limit, offset);
    const res = await query(
      `SELECT r.id, oi.product_id, r.order_id, r.order_item_id, r.reviewer_name, r.rating, r.title, r.comment, r.is_verified_purchase, r.created_at,
              p.name AS product_name, p.slug AS product_slug
       FROM reviews r
       LEFT JOIN order_items oi ON oi.id = r.order_item_id
       LEFT JOIN products p ON p.id = oi.product_id
       WHERE ${where}
       ORDER BY r.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const totalPages = Math.max(Math.ceil(total / limit), 1);
    return NextResponse.json({
      ok: true,
      data: res.rows,
      meta: { page, limit, total, totalPages, hasPrev: page > 1, hasNext: page < totalPages },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/reviews:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
