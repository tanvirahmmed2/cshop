import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(_request, { params }) {
  try {
    const { slug } = await params;
    const prodRes = await query(
      `SELECT p.id, p.name, p.slug, p.sku_prefix, p.short_description, p.description,
              p.unit, p.tax_rate, p.is_featured, p.tags, p.created_at,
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

    const [variants, images, reviews, related] = await Promise.all([
      query(
        `SELECT pv.id, pv.sku, pv.barcode, pv.name, pv.attributes, pv.selling_price, pv.compare_at_price, pv.is_default,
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
        `SELECT id, reviewer_name, rating, title, comment, is_verified_purchase, created_at
         FROM reviews
         WHERE product_id = $1 AND status = 'approved' AND deleted_at IS NULL
         ORDER BY created_at DESC
         LIMIT 20`,
        [product.id]
      ),
      query(
        `SELECT p.id, p.name, p.slug, c.name AS category_name,
                (SELECT pv.selling_price FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL ORDER BY pv.is_default DESC LIMIT 1) AS price,
                (SELECT pv.compare_at_price FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL ORDER BY pv.is_default DESC LIMIT 1) AS compare_at_price,
                (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
         FROM products p
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE p.id <> $1 AND p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
           AND ($2::uuid IS NULL OR p.category_id = $2)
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
        reviews: reviews.rows,
        related: related.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/[slug]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
