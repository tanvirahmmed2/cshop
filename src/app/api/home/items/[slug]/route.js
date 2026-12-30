import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(_request, { params }) {
  try {
    const { slug } = await params;
    const prodRes = await query(
      `SELECT p.id, p.name, p.slug, p.description, p.features,
              p.is_featured, p.tags, p.created_at,
              c.id AS category_id, c.name AS category_name, c.slug AS category_slug,
              b.id AS brand_id, b.name AS brand_name, b.slug AS brand_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
       LEFT JOIN brands b ON b.id = p.brand_id AND b.deleted_at IS NULL
       WHERE p.slug = $1 AND p.deleted_at IS NULL AND p.status = 'active'
       LIMIT 1`,
      [slug]
    );
    const product = prodRes.rows[0];
    if (!product) {
      return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    }

    const [variants, images, related] = await Promise.all([
      query(
        `SELECT pv.id, pv.barcode, pv.name, pv.selling_price,
                pv.discount, pv.discount_type,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
                CASE WHEN pv.discount > 0 THEN pv.selling_price ELSE NULL END AS compare_at_price,
                pv.is_default,
                COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int AS available_stock
         FROM product_variants pv
         LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id
         WHERE pv.product_id = $1 AND pv.deleted_at IS NULL AND pv.is_active = TRUE
         GROUP BY pv.id
         ORDER BY pv.is_default DESC, pv.sort_order ASC`,
        [product.id]
      ),
      query(
        `SELECT id, variant_id, image_url, alt_text, is_primary
         FROM product_variant_images
         WHERE product_id = $1
         ORDER BY is_primary DESC, sort_order ASC`,
        [product.id]
      ),
      query(
        `SELECT p.id, p.name, p.slug, c.name AS category_name,
                def_v.id AS default_variant_id,
                (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
                COALESCE(def_v.final_price, 0)::numeric AS price,
                CASE WHEN COALESCE(def_v.discount_amount, 0) > 0 THEN def_v.selling_price::numeric ELSE NULL END AS compare_at_price,
                COALESCE(def_v.discount, 0)::numeric AS discount,
                COALESCE(def_v.discount_type, 'fixed') AS discount_type,
                COALESCE(def_v.discount_amount, 0)::numeric AS discount_amount,
                COALESCE(stk.available_stock, 0)::int AS available_stock,
                (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN LATERAL (
           SELECT pv.id, pv.selling_price, pv.discount, pv.discount_type,
                  ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                  GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price
           FROM product_variants pv
           WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE
           ORDER BY pv.is_default DESC, pv.sort_order ASC LIMIT 1
         ) def_v ON TRUE
         LEFT JOIN LATERAL (
           SELECT COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int AS available_stock
           FROM product_variant_stocks s
           INNER JOIN product_variants pv2 ON pv2.id = s.variant_id AND pv2.deleted_at IS NULL
           WHERE pv2.product_id = p.id
         ) stk ON TRUE
         WHERE p.id <> $1 AND p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
           AND $2::uuid IS NOT NULL AND p.category_id = $2
           AND COALESCE(stk.available_stock, 0) > 0
         ORDER BY p.is_featured DESC, p.created_at DESC
         LIMIT 6`,
        [product.id, product.category_id]
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        ...product,
        variants: variants.rows,
        images: images.rows,
        related: related.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/[slug]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
