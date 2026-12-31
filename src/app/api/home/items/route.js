import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

const SORT_MAP = {
  newest: 'p.created_at DESC',
  oldest: 'p.created_at ASC',
  featured: 'p.is_featured DESC, p.created_at DESC',
  name_asc: 'p.name ASC',
  name_desc: 'p.name DESC',
  price_asc: 'COALESCE(def_v.final_price, 0) ASC, p.created_at DESC',
  price_desc: 'COALESCE(def_v.final_price, 0) DESC, p.created_at DESC',
  discount_desc: 'COALESCE(def_v.discount_amount, 0) DESC, p.created_at DESC',
};

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawPage = Number(searchParams.get('page') || 1);
    const rawLimit = Number(searchParams.get('limit') || 12);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 60) : 12;
    const offset = (page - 1) * limit;

    const search = (searchParams.get('q') || searchParams.get('search') || '').trim();
    const category = (searchParams.get('category') || '').trim();
    const brand = (searchParams.get('brand') || '').trim();
    const minPriceRaw = searchParams.get('min_price');
    const maxPriceRaw = searchParams.get('max_price');
    const featured = searchParams.get('featured');
    const discounted = searchParams.get('discounted');
    const inStock = searchParams.get('in_stock');
    const sortKey = (searchParams.get('sort') || 'featured').trim();
    const orderBy = SORT_MAP[sortKey] || SORT_MAP.featured;

    const clauses = [
      `p.deleted_at IS NULL`,
      `p.status = 'active'`,
      `p.is_online_visible = TRUE`,
    ];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      clauses.push(
        `(p.name ILIKE $${idx} OR p.description ILIKE $${idx} OR c.name ILIKE $${idx} OR b.name ILIKE $${idx} OR EXISTS (SELECT 1 FROM product_variants pv_s WHERE pv_s.product_id = p.id AND pv_s.deleted_at IS NULL AND COALESCE(pv_s.barcode, '') ILIKE $${idx}))`
      );
    }
    if (category) {
      params.push(category);
      clauses.push(
        `p.category_id IN (
          WITH RECURSIVE cat_tree AS (
            SELECT id FROM categories WHERE slug = $${params.length} AND deleted_at IS NULL AND is_active = TRUE
            UNION ALL
            SELECT c2.id FROM categories c2
            INNER JOIN cat_tree ct ON c2.parent_id = ct.id
            WHERE c2.deleted_at IS NULL AND c2.is_active = TRUE
          )
          SELECT id FROM cat_tree
        )`
      );
    }
    if (brand) {
      params.push(brand);
      clauses.push(`b.slug = $${params.length}`);
    }
    if (minPriceRaw !== null && minPriceRaw !== '' && Number.isFinite(Number(minPriceRaw))) {
      params.push(Number(minPriceRaw));
      clauses.push(`COALESCE(def_v.final_price, 0) >= $${params.length}`);
    }
    if (maxPriceRaw !== null && maxPriceRaw !== '' && Number.isFinite(Number(maxPriceRaw))) {
      params.push(Number(maxPriceRaw));
      clauses.push(`COALESCE(def_v.final_price, 0) <= $${params.length}`);
    }
    if (featured === 'true' || featured === '1') {
      clauses.push(`p.is_featured = TRUE`);
    }
    if (discounted === 'true' || discounted === '1') {
      clauses.push(`COALESCE(def_v.discount_amount, 0) > 0`);
    }
    if (inStock === 'true' || inStock === '1') {
      clauses.push(`COALESCE(stk.available_stock, 0) > 0`);
    }

    const baseFrom = `
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
      LEFT JOIN brands b ON b.id = p.brand_id AND b.deleted_at IS NULL
      LEFT JOIN LATERAL (
        SELECT pv.id, pv.barcode, pv.selling_price, pv.discount, pv.discount_type,
               ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
               GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price
        FROM product_variants pv
        WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE
        ORDER BY pv.is_default DESC, pv.sort_order ASC
        LIMIT 1
      ) def_v ON TRUE
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int AS available_stock
        FROM product_variant_stocks s
        INNER JOIN product_variants pv2 ON pv2.id = s.variant_id AND pv2.deleted_at IS NULL
        WHERE pv2.product_id = p.id
      ) stk ON TRUE
      LEFT JOIN LATERAL (
        SELECT img.image_url, img.alt_text
        FROM product_variant_images img
        WHERE img.product_id = p.id
        ORDER BY img.is_primary DESC, img.sort_order ASC
        LIMIT 1
      ) prim_img ON TRUE
    `;

    const where = clauses.join(' AND ');
    const countRes = await query(`SELECT COUNT(*)::int AS total ${baseFrom} WHERE ${where}`, params);
    const total = countRes.rows[0]?.total || 0;

    params.push(limit, offset);
    const rowsRes = await query(
      `SELECT p.id, p.name, p.slug, p.features, p.is_featured, p.created_at,
              c.name AS category_name, c.slug AS category_slug,
              b.name AS brand_name, b.slug AS brand_slug,
              def_v.id AS default_variant_id, def_v.barcode,
              (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
              COALESCE(def_v.final_price, 0)::numeric AS price,
              CASE WHEN COALESCE(def_v.discount_amount, 0) > 0 THEN def_v.selling_price::numeric ELSE NULL END AS compare_at_price,
              COALESCE(def_v.selling_price, 0)::numeric AS selling_price,
              COALESCE(def_v.discount, 0)::numeric AS discount,
              COALESCE(def_v.discount_type, 'fixed') AS discount_type,
              COALESCE(def_v.discount_amount, 0)::numeric AS discount_amount,
              COALESCE(stk.available_stock, 0)::int AS available_stock,
              prim_img.image_url, prim_img.alt_text
       ${baseFrom}
       WHERE ${where}
       ORDER BY ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const totalPages = Math.max(Math.ceil(total / limit), 1);
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
