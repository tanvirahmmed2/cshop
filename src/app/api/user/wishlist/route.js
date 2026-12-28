import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

const createSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT w.id, w.product_id, w.variant_id, w.created_at,
              p.name AS product_name, p.slug AS product_slug,
              COALESCE(pv.selling_price, (SELECT MIN(pv2.selling_price) FROM product_variants pv2 WHERE pv2.product_id = p.id AND pv2.deleted_at IS NULL)) AS price,
              (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
       FROM wishlists w
       INNER JOIN products p ON p.id = w.product_id
       LEFT JOIN product_variants pv ON pv.id = w.variant_id
       WHERE w.user_id = $1 AND p.deleted_at IS NULL
       ORDER BY w.created_at DESC`,
      [auth.user.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/wishlist:GET]', err.message);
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
    const res = await query(
      `INSERT INTO wishlists (user_id, product_id, variant_id)
       VALUES ($1,$2,$3)
       ON CONFLICT DO NOTHING
       RETURNING id, product_id, variant_id, created_at`,
      [auth.user.id, parsed.data.product_id, parsed.data.variant_id || null]
    );
    return NextResponse.json({ ok: true, message: 'Added to wishlist.', data: res.rows[0] || { added: true } }, { status: 201 });
  } catch (err) {
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 400 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Wishlist id required.' }, { status: 400 });
    await query(`DELETE FROM wishlists WHERE id = $1 AND user_id = $2`, [id, auth.user.id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
