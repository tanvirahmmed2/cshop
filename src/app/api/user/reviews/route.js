import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logUserActivity, requireUser } from '@/lib/middlewares/user';

const createSchema = z.object({
  product_id: z.string().uuid('Please select a product.'),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(150).optional().or(z.literal('')),
  comment: z.string().trim().min(3, 'Review comment is required.').max(2000),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const [reviewsRes, productsRes] = await Promise.all([
      query(
        `SELECT r.id, r.product_id, p.name AS product_name, p.slug AS product_slug,
                r.reviewer_name, r.rating, r.title, r.comment, r.is_verified_purchase, r.status, r.created_at
         FROM reviews r
         LEFT JOIN products p ON p.id = r.product_id
         WHERE r.user_id = $1 AND r.deleted_at IS NULL
         ORDER BY r.created_at DESC`,
        [auth.user.id]
      ),
      query(`SELECT id, name, slug FROM products WHERE deleted_at IS NULL AND status = 'active' ORDER BY name ASC LIMIT 100`),
    ]);
    return NextResponse.json({ ok: true, data: reviewsRes.rows, meta: { products: productsRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/reviews:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const purchasedRes = await query(
      `SELECT 1 FROM order_items oi
       INNER JOIN orders o ON o.id = oi.order_id
       WHERE oi.product_id = $1 AND (o.user_id = $2 OR o.customer_id IN (SELECT id FROM customers WHERE user_id = $2))
       LIMIT 1`,
      [d.product_id, auth.user.id]
    );
    const isVerified = purchasedRes.rowCount > 0;

    const res = await query(
      `INSERT INTO reviews (product_id, user_id, reviewer_name, rating, title, comment, is_verified_purchase, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'approved')
       RETURNING id, product_id, reviewer_name, rating, title, comment, is_verified_purchase, status, created_at`,
      [d.product_id, auth.user.id, auth.user.full_name, d.rating, d.title || null, d.comment, isVerified]
    );
    await logUserActivity({ account: auth.user, module: 'reviews', action: 'create', entityType: 'reviews', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Review submitted.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 400 });
    console.error('[api/user/reviews:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Review id required.' }, { status: 400 });
    await query(`UPDATE reviews SET deleted_at = NOW() WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`, [id, auth.user.id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/user/reviews:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
