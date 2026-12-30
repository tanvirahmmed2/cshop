import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get('limit') || 12);
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 40) : 12;

    const res = await query(
      `SELECT p.id, p.name, p.slug, c.name AS category_name,
              COALESCE(SUM(oi.quantity), 0)::int AS total_sold,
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
       LEFT JOIN order_items oi ON oi.product_id = p.id
       LEFT JOIN LATERAL (
         SELECT pv.id, pv.selling_price, pv.discount, pv.discount_type,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price
         FROM product_variants pv
         WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE
         ORDER BY pv.is_default DESC, pv.sort_order ASC LIMIT 1
       ) def_v ON TRUE
       WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
       GROUP BY p.id, c.name, def_v.id, def_v.final_price, def_v.selling_price, def_v.discount, def_v.discount_type, def_v.discount_amount
       ORDER BY total_sold DESC, p.is_featured DESC, p.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/top-sales:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
