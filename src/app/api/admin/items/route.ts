import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(1, 'SKU is required').max(100),
  barcode: z.string().trim().max(100).optional().or(z.literal('')),
  name: z.string().trim().min(1).max(255).default('Default'),
  attributes: z.record(z.string(), z.any()).optional().default({}),
  cost_price: z.coerce.number().min(0).default(0),
  wholesale_price: z.coerce.number().min(0).nullable().optional(),
  selling_price: z.coerce.number().min(0).default(0),
  compare_at_price: z.coerce.number().min(0).nullable().optional(),
  is_default: z.boolean().optional(),
  is_active: z.boolean().default(true),
});

const createSchema = z.object({
  name: z.string().trim().min(2).max(255),
  brand_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  unit_id: z.string().uuid().nullable().optional(),
  sku_prefix: z.string().trim().max(60).optional().or(z.literal('')),
  short_description: z.string().trim().max(1000).optional().or(z.literal('')),
  description: z.string().trim().max(10000).optional().or(z.literal('')),
  is_featured: z.boolean().default(false),
  is_online_visible: z.boolean().default(true),
  is_pos_visible: z.boolean().default(true),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).default('active'),
  tags: z.array(z.string().trim()).optional().default([]),
  variants: z.array(variantSchema).min(1, 'At least one product variant is required.'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const categoryId = (searchParams.get('category_id') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['p.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(p.name ILIKE $${i} OR p.slug ILIKE $${i} OR EXISTS (SELECT 1 FROM product_variants pv2 WHERE pv2.product_id = p.id AND (pv2.sku ILIKE $${i} OR COALESCE(pv2.barcode,'') ILIKE $${i})))`);
    }
    if (status) { params.push(status); clauses.push(`p.status = $${params.length}`); }
    if (categoryId) { params.push(categoryId); clauses.push(`p.category_id = $${params.length}`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes, brandsRes, catsRes, unitsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM products p WHERE ${whereSql}`, params),
      query(
        `SELECT p.id, p.name, p.slug, p.sku_prefix, p.brand_id, b.name AS brand_name,
                p.category_id, c.name AS category_name, p.unit_id, u.name AS unit_name,
                p.is_featured, p.is_online_visible, p.is_pos_visible, p.status, p.created_at,
                (SELECT COUNT(*)::int FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL) AS variant_count,
                (SELECT MIN(pv.selling_price) FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL) AS min_price,
                (SELECT COALESCE(SUM(s.quantity),0)::int FROM product_variant_stocks s INNER JOIN product_variants pv ON pv.id = s.variant_id WHERE pv.product_id = p.id AND pv.deleted_at IS NULL) AS total_stock,
                (SELECT img.image_url FROM product_variant_images img WHERE img.product_id = p.id ORDER BY img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
         FROM products p
         LEFT JOIN brands b ON b.id = p.brand_id
         LEFT JOIN categories c ON c.id = p.category_id
         LEFT JOIN product_units u ON u.id = p.unit_id
         WHERE ${whereSql}
         ORDER BY p.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(`SELECT id, name FROM brands WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name FROM categories WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name, slug, type FROM product_units ORDER BY type ASC, name ASC`),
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
        brands: brandsRes.rows,
        categories: catsRes.rows,
        units: unitsRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/items:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    const d = parsed.data;
    const slug = `${toSlug(d.name)}-${Date.now().toString(36).slice(-4)}`;

    const created = await withTransaction(async (client) => {
      const pRes = await client.query(
        `INSERT INTO products
           (brand_id, category_id, unit_id, name, slug, sku_prefix, short_description, description,
            is_featured, is_online_visible, is_pos_visible, status, tags, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'admin')
         RETURNING id, name, slug, brand_id, category_id, unit_id, status, created_at`,
        [
          d.brand_id || null,
          d.category_id || null,
          d.unit_id || null,
          d.name,
          slug,
          d.sku_prefix || null,
          d.short_description || null,
          d.description || null,
          d.is_featured,
          d.is_online_visible,
          d.is_pos_visible,
          d.status,
          d.tags || [],
          auth.admin.id,
        ]
      );
      const product = pRes.rows[0];
      const variants = [];
      for (let i = 0; i < d.variants.length; i++) {
        const v = d.variants[i];
        const vRes = await client.query(
          `INSERT INTO product_variants
             (product_id, sku, barcode, name, attributes, cost_price, wholesale_price, selling_price, compare_at_price, is_default, is_active, sort_order)
           VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12)
           RETURNING id, product_id, sku, barcode, name, cost_price, wholesale_price, selling_price, compare_at_price, is_default, is_active`,
          [
            product.id,
            v.sku.trim(),
            v.barcode ? v.barcode.trim() : null,
            v.name || 'Default',
            JSON.stringify(v.attributes || {}),
            v.cost_price,
            v.wholesale_price ?? null,
            v.selling_price,
            v.compare_at_price ?? null,
            i === 0 ? true : Boolean(v.is_default),
            v.is_active,
            i,
          ]
        );
        variants.push(vRes.rows[0]);
      }
      return { ...product, variants };
    });

    await logAdminActivity({ account: auth.admin, module: 'items', action: 'create', entityType: 'products', entityId: created.id, description: `Created product ${created.name} (${created.variants.length} variants)`, request });
    return NextResponse.json({ ok: true, message: 'Product and variants saved.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate SKU, barcode, or product slug.' }, { status: 409 });
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Referenced brand, category, or unit not found.' }, { status: 400 });
    console.error('[api/admin/items:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Product id required.' }, { status: 400 });
    const res = await query(`UPDATE products SET deleted_at = NOW(), status = 'archived' WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'items', action: 'delete', entityType: 'products', entityId: id, description: `Deleted product ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/items:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
