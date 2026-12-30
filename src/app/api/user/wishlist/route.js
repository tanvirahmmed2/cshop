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
              c.name AS category_name,
              CASE
                WHEN pv.id IS NOT NULL THEN pv.name
                ELSE def_v.name
              END AS variant_name,
              COALESCE(pv.id, def_v.id) AS resolved_variant_id,
              COALESCE(
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0),
                def_v.final_price,
                0
              )::numeric AS price,
              CASE
                WHEN COALESCE(pv.discount, def_v.discount, 0) > 0
                  THEN COALESCE(pv.selling_price, def_v.selling_price)::numeric
                ELSE NULL
              END AS compare_at_price,
              COALESCE(pv.discount, def_v.discount, 0)::numeric AS discount,
              COALESCE(pv.discount_type, def_v.discount_type, 'fixed') AS discount_type,
              CASE
                WHEN w.variant_id IS NOT NULL THEN COALESCE((
                  SELECT SUM(s.quantity - s.reserved_quantity)::int
                  FROM product_variant_stocks s
                  WHERE s.variant_id = w.variant_id
                ), 0)
                ELSE COALESCE((
                  SELECT SUM(s2.quantity - s2.reserved_quantity)::int
                  FROM product_variant_stocks s2
                  INNER JOIN product_variants pv3 ON pv3.id = s2.variant_id AND pv3.deleted_at IS NULL
                  WHERE pv3.product_id = p.id
                ), 0)
              END AS available_stock,
              (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
              (SELECT img.image_url
               FROM product_variant_images img
               WHERE img.product_id = p.id
               ORDER BY (CASE WHEN img.variant_id = COALESCE(w.variant_id, def_v.id) THEN 0 ELSE 1 END), img.is_primary DESC, img.sort_order ASC
               LIMIT 1) AS image_url
       FROM wishlists w
       INNER JOIN products p ON p.id = w.product_id
       LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
       LEFT JOIN product_variants pv ON pv.id = w.variant_id AND pv.deleted_at IS NULL
       LEFT JOIN LATERAL (
         SELECT pv2.id, pv2.name, pv2.selling_price, pv2.discount, pv2.discount_type,
                GREATEST(ROUND(pv2.selling_price - CASE WHEN pv2.discount_type = 'percentage' THEN (pv2.selling_price * LEAST(pv2.discount, 100)) / 100.0 ELSE LEAST(pv2.discount, pv2.selling_price) END, 2), 0)::numeric AS final_price
         FROM product_variants pv2
         WHERE pv2.product_id = p.id AND pv2.deleted_at IS NULL AND pv2.is_active = TRUE
         ORDER BY pv2.is_default DESC, pv2.sort_order ASC
         LIMIT 1
       ) def_v ON TRUE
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
  } catch {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
