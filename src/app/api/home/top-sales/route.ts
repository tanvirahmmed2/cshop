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
              (SELECT pv.selling_price FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE ORDER BY pv.is_default DESC, pv.sort_order ASC LIMIT 1) AS price,
              (SELECT pv.compare_at_price FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL AND pv.is_active = TRUE ORDER BY pv.is_default DESC, pv.sort_order ASC LIMIT 1) AS compare_at_price,
              (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id AND c.deleted_at IS NULL
       LEFT JOIN order_items oi ON oi.product_id = p.id
       WHERE p.deleted_at IS NULL AND p.status = 'active' AND p.is_online_visible = TRUE
       GROUP BY p.id, c.name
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
