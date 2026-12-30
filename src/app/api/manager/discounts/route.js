import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const applySchema = z.object({
  scope: z.enum(['single', 'multiple', 'category']),
  variant_id: z.string().uuid().optional(),
  variant_ids: z.array(z.string().uuid()).optional(),
  category_id: z.string().uuid().optional(),
  include_subcategories: z.boolean().optional().default(true),
  discount_type: z.enum(['fixed', 'percentage']),
  discount: z.coerce.number().min(0, 'Discount cannot be negative.'),
}).superRefine((d, ctx) => {
  if (d.scope === 'single' && !d.variant_id) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please select a product variant.', path: ['variant_id'] });
  }
  if (d.scope === 'multiple' && (!Array.isArray(d.variant_ids) || d.variant_ids.length === 0)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please select at least one product variant.', path: ['variant_ids'] });
  }
  if (d.scope === 'category' && !d.category_id) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Please select a category.', path: ['category_id'] });
  }
  if (d.discount_type === 'percentage' && d.discount > 100) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Percentage discount cannot exceed 100%.', path: ['discount'] });
  }
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('discounts.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const categoryId = (searchParams.get('category_id') || '').trim();
    const onlyDiscounted = searchParams.get('only_discounted') === 'true' || searchParams.get('only_discounted') === '1';
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 30)) || 30));
    const offset = (page - 1) * limit;

    const clauses = ['pv.deleted_at IS NULL', 'p.deleted_at IS NULL'];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(p.name ILIKE $${i} OR pv.name ILIKE $${i} OR COALESCE(pv.barcode, '') ILIKE $${i})`);
    }
    if (categoryId) {
      params.push(categoryId);
      const i = params.length;
      clauses.push(`p.category_id IN (
        WITH RECURSIVE cat_tree AS (
          SELECT id FROM categories WHERE id = $${i} AND deleted_at IS NULL
          UNION ALL
          SELECT c2.id FROM categories c2 INNER JOIN cat_tree ct ON c2.parent_id = ct.id WHERE c2.deleted_at IS NULL
        )
        SELECT id FROM cat_tree
      )`);
    }
    if (onlyDiscounted) {
      clauses.push(`pv.discount > 0`);
    }

    const whereSql = clauses.join(' AND ');

    const [countRes, rowsRes, statsRes, categoriesRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE ${whereSql}`,
        params
      ),
      query(
        `SELECT pv.id, pv.product_id, pv.name AS variant_name, pv.barcode,
                pv.selling_price, pv.cost_price, pv.discount, pv.discount_type,
                pv.is_default, pv.is_active, pv.updated_at,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
                p.name AS product_name, p.slug AS product_slug, p.category_id,
                c.name AS category_name, b.name AS brand_name,
                (SELECT img.image_url FROM product_variant_images img WHERE img.variant_id = pv.id OR img.product_id = p.id ORDER BY (CASE WHEN img.variant_id = pv.id THEN 0 ELSE 1 END), img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN brands b ON b.id = p.brand_id
         WHERE ${whereSql}
         ORDER BY (CASE WHEN pv.discount > 0 THEN 0 ELSE 1 END), p.name ASC, pv.is_default DESC, pv.sort_order ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(
        `SELECT COUNT(*)::int AS total_variants,
                COUNT(*) FILTER (WHERE pv.discount > 0)::int AS discounted_count
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL`
      ),
      query(
        `SELECT c.id, c.name, c.parent_id,
                (SELECT COUNT(*)::int FROM product_variants pv2 INNER JOIN products p2 ON p2.id = pv2.product_id WHERE pv2.deleted_at IS NULL AND p2.deleted_at IS NULL AND p2.category_id = c.id) AS direct_variant_count
         FROM categories c
         WHERE c.deleted_at IS NULL
         ORDER BY c.name ASC`
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
        total_variants: statsRes.rows[0]?.total_variants || 0,
        discounted_count: statsRes.rows[0]?.discounted_count || 0,
        categories: categoriesRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/discounts:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('discounts.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = applySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const discountValue = Number(d.discount.toFixed(2));
    const effectiveType = discountValue === 0 ? 'fixed' : d.discount_type;

    const result = await withTransaction(async (client) => {
      let targetRes;
      if (d.scope === 'single') {
        targetRes = await client.query(
          `SELECT pv.id, pv.name AS variant_name, p.name AS product_name, pv.selling_price
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.id = $1 AND pv.deleted_at IS NULL AND p.deleted_at IS NULL
           FOR UPDATE OF pv`,
          [d.variant_id]
        );
      } else if (d.scope === 'multiple') {
        const uniqueIds = Array.from(new Set(d.variant_ids));
        targetRes = await client.query(
          `SELECT pv.id, pv.name AS variant_name, p.name AS product_name, pv.selling_price
           FROM product_variants pv
           INNER JOIN products p ON p.id = pv.product_id
           WHERE pv.id = ANY($1::uuid[]) AND pv.deleted_at IS NULL AND p.deleted_at IS NULL
           FOR UPDATE OF pv`,
          [uniqueIds]
        );
      } else {
        if (d.include_subcategories) {
          targetRes = await client.query(
            `WITH RECURSIVE cat_tree AS (
               SELECT id FROM categories WHERE id = $1 AND deleted_at IS NULL
               UNION ALL
               SELECT c2.id FROM categories c2 INNER JOIN cat_tree ct ON c2.parent_id = ct.id WHERE c2.deleted_at IS NULL
             )
             SELECT pv.id, pv.name AS variant_name, p.name AS product_name, pv.selling_price
             FROM product_variants pv
             INNER JOIN products p ON p.id = pv.product_id
             WHERE p.category_id IN (SELECT id FROM cat_tree) AND pv.deleted_at IS NULL AND p.deleted_at IS NULL
             FOR UPDATE OF pv`,
            [d.category_id]
          );
        } else {
          targetRes = await client.query(
            `SELECT pv.id, pv.name AS variant_name, p.name AS product_name, pv.selling_price
             FROM product_variants pv
             INNER JOIN products p ON p.id = pv.product_id
             WHERE p.category_id = $1 AND pv.deleted_at IS NULL AND p.deleted_at IS NULL
             FOR UPDATE OF pv`,
            [d.category_id]
          );
        }
      }

      const targets = targetRes.rows;
      if (targets.length === 0) {
        const err = new Error('No matching product variants found.');
        err.status = 404;
        throw err;
      }

      if (effectiveType === 'fixed' && discountValue > 0) {
        const invalid = targets.find((t) => discountValue > Number(t.selling_price));
        if (invalid) {
          const err = new Error(
            `Fixed discount (৳${discountValue}) exceeds selling price (৳${Number(invalid.selling_price)}) for "${invalid.product_name} - ${invalid.variant_name}".`
          );
          err.status = 422;
          throw err;
        }
      }

      const ids = targets.map((t) => t.id);
      const updRes = await client.query(
        `UPDATE product_variants
         SET discount = $1, discount_type = $2, updated_at = NOW()
         WHERE id = ANY($3::uuid[])
         RETURNING id, product_id, name, selling_price, discount, discount_type`,
        [discountValue, effectiveType, ids]
      );

      return { updated_count: updRes.rowCount, scope: d.scope, discount_type: effectiveType, discount: discountValue, variants: updRes.rows };
    });

    await logManagerActivity({
      account: auth.manager,
      branchId: auth.manager.branch_id,
      module: 'discounts',
      action: discountValue === 0 ? 'clear' : 'apply',
      entityType: 'product_variants',
      entityId: d.scope === 'single' ? d.variant_id : (d.scope === 'category' ? d.category_id : null),
      description: discountValue === 0
        ? `Cleared discount on ${result.updated_count} variant(s) (scope: ${d.scope})`
        : `Applied ${effectiveType === 'percentage' ? `${discountValue}%` : `৳${discountValue}`} discount to ${result.updated_count} variant(s) (scope: ${d.scope})`,
      request,
    });

    return NextResponse.json({
      ok: true,
      message: discountValue === 0
        ? `Cleared discount on ${result.updated_count} variant(s).`
        : `Discount applied to ${result.updated_count} variant(s).`,
      data: result,
    });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    if (err?.code === '23514') return NextResponse.json({ ok: false, error: 'Discount violates price or percentage limit.' }, { status: 422 });
    console.error('[api/manager/discounts:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
