import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

const SORT_MAP = {
  featured: 'p.is_featured DESC, p.created_at DESC',
  newest: 'p.created_at DESC',
  name_asc: 'p.name ASC',
  price_asc: 'COALESCE(def_v.final_price, 0) ASC',
  price_desc: 'COALESCE(def_v.final_price, 0) DESC',
};

export async function GET(request, { params }) {
  try {
    const { slug } = await params;
    const catRes = await query(
      `SELECT id, parent_id, name, slug, description, image_url
       FROM categories
       WHERE slug = $1 AND deleted_at IS NULL AND is_active = TRUE
       LIMIT 1`,
      [slug]
    );
    const category = catRes.rows[0];
    if (!category) {
      return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const rawPage = Number(searchParams.get('page') || 1);
    const rawLimit = Number(searchParams.get('limit') || 12);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 60) : 12;
    const offset = (page - 1) * limit;
    const sortKey = (searchParams.get('sort') || 'featured').trim();
    const orderBy = SORT_MAP[sortKey] || SORT_MAP.featured;

    const countRes = await query(
      `WITH RECURSIVE cat_tree AS (
         SELECT id FROM categories WHERE id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT c.id FROM categories c
         INNER JOIN cat_tree ct ON c.parent_id = ct.id
         WHERE c.deleted_at IS NULL AND c.is_active = TRUE
       )
       SELECT COUNT(*)::int AS total
       FROM products p
       WHERE p.category_id IN (SELECT id FROM cat_tree)
         AND p.deleted_at IS NULL
         AND p.status = 'active'
         AND p.is_online_visible = TRUE`,
      [category.id]
    );
    const total = countRes.rows[0]?.total || 0;

    const itemsRes = await query(
      `WITH RECURSIVE cat_tree AS (
         SELECT id FROM categories WHERE id = $1 AND deleted_at IS NULL
         UNION ALL
         SELECT c.id FROM categories c
         INNER JOIN cat_tree ct ON c.parent_id = ct.id
         WHERE c.deleted_at IS NULL AND c.is_active = TRUE
       )
       SELECT p.id, p.name, p.slug, p.features, p.is_featured,
              COALESCE(pc.name, '') AS category_name,
              COALESCE(pc.slug, '') AS category_slug,
              def_v.id AS default_variant_id,
              (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
              COALESCE(def_v.final_price, 0)::numeric AS price,
              CASE WHEN COALESCE(def_v.discount_amount, 0) > 0 THEN def_v.selling_price::numeric ELSE NULL END AS compare_at_price,
              COALESCE(def_v.discount, 0)::numeric AS discount,
              COALESCE(def_v.discount_type, 'fixed') AS discount_type,
              COALESCE(def_v.discount_amount, 0)::numeric AS discount_amount,
              COALESCE(stk.available_stock, 0)::int AS available_stock,
              prim_img.image_url
       FROM products p
       LEFT JOIN categories pc ON pc.id = p.category_id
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
       LEFT JOIN LATERAL (
         SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id
         ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1
       ) prim_img ON TRUE
       WHERE p.category_id IN (SELECT id FROM cat_tree)
         AND p.deleted_at IS NULL
         AND p.status = 'active'
         AND p.is_online_visible = TRUE
       ORDER BY ${orderBy}
       LIMIT $2 OFFSET $3`,
      [category.id, limit, offset]
    );

    const totalPages = Math.max(Math.ceil(total / limit), 1);
    return NextResponse.json({
      ok: true,
      data: { category, items: itemsRes.rows },
      meta: { page, limit, total, totalPages, hasPrev: page > 1, hasNext: page < totalPages },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/category/[slug]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
