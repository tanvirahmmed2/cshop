import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

const SORT_MAP = {
  featured: 'p.is_featured DESC, p.created_at DESC',
  newest: 'p.created_at DESC',
  name_asc: 'p.name ASC',
  price_asc: 'COALESCE(def_v.selling_price, 0) ASC',
  price_desc: 'COALESCE(def_v.selling_price, 0) DESC',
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
      `SELECT COUNT(*)::int AS total
       FROM products p
       WHERE p.category_id = $1 AND p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE`,
      [category.id]
    );
    const total = countRes.rows[0]?.total || 0;

    const itemsRes = await query(
      `SELECT p.id, p.name, p.slug, p.short_description, p.is_featured,
              $2::text AS category_name,
              COALESCE(def_v.selling_price, 0)::numeric AS price,
              def_v.compare_at_price,
              COALESCE(stk.available_stock, 0)::int AS available_stock,
              prim_img.image_url
       FROM products p
       LEFT JOIN LATERAL (
         SELECT pv.selling_price, pv.compare_at_price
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
       WHERE p.category_id = $1 AND p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
       ORDER BY ${orderBy}
       LIMIT $3 OFFSET $4`,
      [category.id, category.name, limit, offset]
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
