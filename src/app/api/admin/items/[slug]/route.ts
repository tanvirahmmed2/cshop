import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(1).max(100),
  barcode: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  name: z.string().trim().min(1).max(255).default('Default'),
  attributes: z.record(z.string(), z.any()).optional().default({}),
  cost_price: z.coerce.number().min(0).default(0),
  wholesale_price: z.coerce.number().min(0).nullable().optional(),
  selling_price: z.coerce.number().min(0).default(0),
  compare_at_price: z.coerce.number().min(0).nullable().optional(),
  is_default: z.boolean().optional(),
  is_active: z.boolean().default(true),
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(255).optional(),
  brand_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  unit_id: z.string().uuid().nullable().optional(),
  sku_prefix: z.string().trim().max(60).nullable().optional(),
  short_description: z.string().trim().max(1000).nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  is_featured: z.boolean().optional(),
  is_online_visible: z.boolean().optional(),
  is_pos_visible: z.boolean().optional(),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).optional(),
  variants: z.array(variantSchema).min(1).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;
    const { slug } = await params;

    const pRes = await query(
      `SELECT p.id, p.brand_id, p.category_id, p.unit_id, p.name, p.slug, p.sku_prefix,
              p.short_description, p.description, p.is_featured, p.is_online_visible, p.is_pos_visible,
              p.status, p.tags, p.created_at, p.updated_at
       FROM products p
       WHERE p.slug = $1 AND p.deleted_at IS NULL
       LIMIT 1`,
      [slug]
    );
    const product = pRes.rows[0];
    if (!product) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });

    const [vRes, imgRes, brandsRes, catsRes, unitsRes] = await Promise.all([
      query(
        `SELECT pv.id, pv.sku, pv.barcode, pv.name, pv.attributes, pv.cost_price, pv.wholesale_price,
                pv.selling_price, pv.compare_at_price, pv.is_default, pv.is_active, pv.sort_order,
                COALESCE((SELECT SUM(s.quantity)::int FROM product_variant_stocks s WHERE s.variant_id = pv.id), 0) AS total_stock
         FROM product_variants pv
         WHERE pv.product_id = $1 AND pv.deleted_at IS NULL
         ORDER BY pv.is_default DESC, pv.sort_order ASC`,
        [product.id]
      ),
      query(
        `SELECT id, variant_id, product_id, image_url, public_id, is_primary, sort_order
         FROM product_variant_images
         WHERE product_id = $1
         ORDER BY is_primary DESC, sort_order ASC`,
        [product.id]
      ),
      query(`SELECT id, name FROM brands WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name FROM categories WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name, slug, type FROM product_units ORDER BY type ASC, name ASC`),
    ]);

    return NextResponse.json({
      ok: true,
      data: { ...product, variants: vRes.rows, images: imgRes.rows },
      meta: { brands: brandsRes.rows, categories: catsRes.rows, units: unitsRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/items/[slug]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const ex = await client.query(`SELECT id FROM products WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`, [slug]);
      if (!ex.rows[0]) return null;
      const productId = ex.rows[0].id;

      const sets = [];
      const vals = [];
      if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); }
      if (d.brand_id !== undefined) { vals.push(d.brand_id || null); sets.push(`brand_id = $${vals.length}`); }
      if (d.category_id !== undefined) { vals.push(d.category_id || null); sets.push(`category_id = $${vals.length}`); }
      if (d.unit_id !== undefined) { vals.push(d.unit_id || null); sets.push(`unit_id = $${vals.length}`); }
      if (d.sku_prefix !== undefined) { vals.push(d.sku_prefix || null); sets.push(`sku_prefix = $${vals.length}`); }
      if (d.short_description !== undefined) { vals.push(d.short_description || null); sets.push(`short_description = $${vals.length}`); }
      if (d.description !== undefined) { vals.push(d.description || null); sets.push(`description = $${vals.length}`); }
      if (d.is_featured !== undefined) { vals.push(d.is_featured); sets.push(`is_featured = $${vals.length}`); }
      if (d.is_online_visible !== undefined) { vals.push(d.is_online_visible); sets.push(`is_online_visible = $${vals.length}`); }
      if (d.is_pos_visible !== undefined) { vals.push(d.is_pos_visible); sets.push(`is_pos_visible = $${vals.length}`); }
      if (d.status !== undefined) { vals.push(d.status); sets.push(`status = $${vals.length}`); }

      if (sets.length) {
        vals.push(auth.admin.id); sets.push(`updated_by = $${vals.length}`);
        sets.push(`updated_by_type = 'admin'`, `updated_at = NOW()`);
        vals.push(productId);
        await client.query(`UPDATE products SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
      }

      const variants = [];
      if (Array.isArray(d.variants)) {
        for (let i = 0; i < d.variants.length; i++) {
          const v = d.variants[i];
          if (v.id) {
            const vr = await client.query(
              `UPDATE product_variants
               SET sku = $1, barcode = $2, name = $3, attributes = $4::jsonb, cost_price = $5,
                   wholesale_price = $6, selling_price = $7, compare_at_price = $8, is_default = $9, is_active = $10, sort_order = $11, updated_at = NOW()
               WHERE id = $12 AND product_id = $13
               RETURNING id, sku, barcode, name, cost_price, wholesale_price, selling_price, is_default`,
              [v.sku.trim(), v.barcode || null, v.name || 'Default', JSON.stringify(v.attributes || {}), v.cost_price, v.wholesale_price ?? null, v.selling_price, v.compare_at_price ?? null, i === 0 ? true : Boolean(v.is_default), v.is_active, i, v.id, productId]
            );
            if (vr.rows[0]) variants.push(vr.rows[0]);
          } else {
            const vr = await client.query(
              `INSERT INTO product_variants
                 (product_id, sku, barcode, name, attributes, cost_price, wholesale_price, selling_price, compare_at_price, is_default, is_active, sort_order)
               VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12)
               RETURNING id, sku, barcode, name, cost_price, wholesale_price, selling_price, is_default`,
              [productId, v.sku.trim(), v.barcode || null, v.name || 'Default', JSON.stringify(v.attributes || {}), v.cost_price, v.wholesale_price ?? null, v.selling_price, v.compare_at_price ?? null, i === 0 ? true : Boolean(v.is_default), v.is_active, i]
            );
            variants.push(vr.rows[0]);
          }
        }
      }

      const finalP = await client.query(`SELECT id, name, slug, status FROM products WHERE id = $1`, [productId]);
      return { ...finalP.rows[0], variants };
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'items', action: 'update', entityType: 'products', entityId: updated.id, request });
    return NextResponse.json({ ok: true, message: 'Product updated.', data: updated });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate SKU or barcode.' }, { status: 409 });
    console.error('[api/admin/items/[slug]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const res = await query(`UPDATE products SET deleted_at = NOW(), status = 'archived' WHERE slug = $1 AND deleted_at IS NULL RETURNING id, name`, [slug]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'items', action: 'delete', entityType: 'products', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/items/[slug]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
