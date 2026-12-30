import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('products.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const categoryId = (searchParams.get('category_id') || '').trim();

    const clauses = ['pv.deleted_at IS NULL', 'pv.is_active = TRUE', 'p.deleted_at IS NULL'];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(p.name ILIKE $${i} OR COALESCE(pv.name,'') ILIKE $${i} OR COALESCE(pv.barcode,'') ILIKE $${i})`);
    }
    if (categoryId) {
      params.push(categoryId);
      clauses.push(`p.category_id = $${params.length}`);
    }

    const [rowsRes, catRes] = await Promise.all([
      query(
        `WITH active_counts AS (
           SELECT product_id, COUNT(*)::int AS active_variant_count
           FROM product_variants
           WHERE deleted_at IS NULL AND is_active = TRUE
           GROUP BY product_id
         )
         SELECT pv.id AS variant_id,
                pv.product_id,
                p.name AS product_name,
                pv.name AS variant_name,
                pv.barcode,
                pv.selling_price,
                COALESCE(pv.discount, 0) AS discount,
                COALESCE(pv.discount_type, 'fixed') AS discount_type,
                CASE
                  WHEN COALESCE(pv.discount_type, 'fixed') = 'percentage'
                    THEN ROUND((pv.selling_price * LEAST(COALESCE(pv.discount, 0), 100) / 100.0)::numeric, 2)
                  ELSE ROUND(LEAST(COALESCE(pv.discount, 0), pv.selling_price)::numeric, 2)
                END AS discount_amount,
                GREATEST(
                  pv.selling_price - CASE
                    WHEN COALESCE(pv.discount_type, 'fixed') = 'percentage'
                      THEN ROUND((pv.selling_price * LEAST(COALESCE(pv.discount, 0), 100) / 100.0)::numeric, 2)
                    ELSE ROUND(LEAST(COALESCE(pv.discount, 0), pv.selling_price)::numeric, 2)
                  END,
                  0
                ) AS final_price,
                COALESCE(ac.active_variant_count, 1) AS active_variant_count,
                c.name AS category_name
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         LEFT JOIN active_counts ac ON ac.product_id = pv.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY p.name ASC, pv.name ASC
         LIMIT 500`,
        params
      ),
      query(`SELECT id, name FROM categories WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { categories: catRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/price-tags:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
