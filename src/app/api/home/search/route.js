import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get('q') || searchParams.get('search') || '').trim();
    const rawPage = Number(searchParams.get('page') || 1);
    const rawLimit = Number(searchParams.get('limit') || 12);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 48) : 12;
    const offset = (page - 1) * limit;

    if (!q) {
      return NextResponse.json({
        ok: true,
        data: [],
        meta: { page, limit, total: 0, totalPages: 1, hasPrev: false, hasNext: false },
      });
    }

    const pattern = `%${q}%`;
    const countRes = await query(
      `SELECT COUNT(*)::int AS total
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
       LEFT JOIN brands b ON b.id = p.brand_id AND b.deleted_at IS NULL
       WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
         AND (
           p.name ILIKE $1 OR p.description ILIKE $1 OR c.name ILIKE $1 OR b.name ILIKE $1
           OR EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND COALESCE(pv.barcode, '') ILIKE $1)
         )`,
      [pattern]
    );
    const total = countRes.rows[0]?.total || 0;

    const rowsRes = await query(
      `SELECT p.id, p.name, p.slug, p.features, p.is_featured,
              c.name AS category_name, c.slug AS category_slug,
              b.name AS brand_name, b.slug AS brand_slug,
              COALESCE(def_v.final_price, 0)::numeric AS price,
              CASE WHEN COALESCE(def_v.discount_amount, 0) > 0 THEN def_v.selling_price::numeric ELSE NULL END AS compare_at_price,
              COALESCE(def_v.discount, 0)::numeric AS discount,
              COALESCE(def_v.discount_type, 'fixed') AS discount_type,
              COALESCE(def_v.discount_amount, 0)::numeric AS discount_amount,
              def_v.id AS default_variant_id,
              (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
              (SELECT COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int FROM product_variant_stocks s INNER JOIN product_variants pv2 ON pv2.id = s.variant_id AND pv2.deleted_at IS NULL WHERE pv2.product_id = p.id) AS available_stock,
              (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
       LEFT JOIN brands b ON b.id = p.brand_id AND b.deleted_at IS NULL
       LEFT JOIN LATERAL (
         SELECT pv.id, pv.selling_price, pv.discount, pv.discount_type,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price
         FROM product_variants pv
         WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE
         ORDER BY pv.is_default DESC, pv.sort_order ASC LIMIT 1
       ) def_v ON TRUE
       WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
         AND (
           p.name ILIKE $1 OR p.description ILIKE $1 OR c.name ILIKE $1 OR b.name ILIKE $1
           OR EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND COALESCE(pv.barcode, '') ILIKE $1)
         )
       ORDER BY (CASE WHEN p.name ILIKE $1 THEN 0 ELSE 1 END), p.is_featured DESC, p.created_at DESC
       LIMIT $2 OFFSET $3`,
      [pattern, limit, offset]
    );

    const totalPages = Math.max(Math.ceil(total / limit), 1);
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages, hasPrev: page > 1, hasNext: page < totalPages },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/search:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
