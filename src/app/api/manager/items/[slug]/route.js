import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const variantSchema = z.object({
  id: z.string().uuid().optional(),
  barcode: z.string().trim().min(1, 'Barcode is required for every variant.').max(100),
  name: z.string().trim().min(1).max(255).default('Default'),
  cost_price: z.coerce.number().min(0).default(0),
  wholesale_price: z.coerce.number().min(0).nullable().optional(),
  selling_price: z.coerce.number().min(0).default(0),
  discount: z.coerce.number().min(0).default(0),
  discount_type: z.enum(['fixed', 'percentage']).default('fixed'),
  is_default: z.boolean().optional(),
  is_active: z.boolean().default(true),
}).superRefine((v, ctx) => {
  if (v.discount_type === 'percentage' && v.discount > 100) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Percentage discount cannot exceed 100% for variant "${v.name}".`, path: ['discount'] });
  }
  if (v.discount_type === 'fixed' && v.discount > v.selling_price) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Fixed discount cannot exceed selling price for variant "${v.name}".`, path: ['discount'] });
  }
});

const patchSchema = z.object({
  name: z.string().trim().min(2).max(255).optional(),
  brand_id: z.string().uuid().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  unit_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  features: z.array(z.string().trim()).optional(),
  is_featured: z.boolean().optional(),
  is_online_visible: z.boolean().optional(),
  is_pos_visible: z.boolean().optional(),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).optional(),
  tags: z.array(z.string().trim()).optional(),
  variants: z.array(variantSchema).min(1).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('products.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { slug } = await params;

    const pRes = await query(
      `SELECT p.id, p.brand_id, p.category_id, p.unit_id, p.name, p.slug,
              p.description, p.features, p.is_featured, p.is_online_visible, p.is_pos_visible,
              p.status, p.tags, p.created_at, p.updated_at,
              b.name AS brand_name, c.name AS category_name, u.name AS unit_name
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_units u ON u.id = p.unit_id
       WHERE (p.slug = $1 OR p.id::text = $1) AND p.deleted_at IS NULL LIMIT 1`,
      [slug]
    );
    const product = pRes.rows[0];
    if (!product) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });

    const [vRes, imgRes, brandsRes, catsRes, unitsRes] = await Promise.all([
      query(
        `SELECT pv.id, pv.barcode, pv.name, pv.cost_price, pv.wholesale_price,
                pv.selling_price, pv.discount, pv.discount_type,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
                pv.is_default, pv.is_active, pv.sort_order,
                COALESCE(s.quantity - s.reserved_quantity, 0)::int AS branch_stock
         FROM product_variants pv
         LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id AND s.branch_id = $2
         WHERE pv.product_id = $1 AND pv.deleted_at IS NULL
         ORDER BY pv.is_default DESC, pv.sort_order ASC`,
        [product.id, branchId]
      ),
      query(`SELECT id, variant_id, product_id, image_url, public_id, alt_text, is_primary, sort_order FROM product_variant_images WHERE product_id = $1 ORDER BY is_primary DESC, sort_order ASC`, [product.id]),
      query(`SELECT id, name FROM brands WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name FROM categories WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name, slug, type FROM product_units ORDER BY type ASC, name ASC`),
    ]);

    return NextResponse.json({ ok: true, data: { ...product, variants: vRes.rows, images: imgRes.rows }, meta: { brands: brandsRes.rows, categories: catsRes.rows, units: unitsRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireManagerPermission('products.manage');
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
      if (d.description !== undefined) { vals.push(d.description || null); sets.push(`description = $${vals.length}`); }
      if (d.features !== undefined) { vals.push(d.features); sets.push(`features = $${vals.length}`); }
      if (d.is_featured !== undefined) { vals.push(d.is_featured); sets.push(`is_featured = $${vals.length}`); }
      if (d.is_online_visible !== undefined) { vals.push(d.is_online_visible); sets.push(`is_online_visible = $${vals.length}`); }
      if (d.is_pos_visible !== undefined) { vals.push(d.is_pos_visible); sets.push(`is_pos_visible = $${vals.length}`); }
      if (d.status !== undefined) { vals.push(d.status); sets.push(`status = $${vals.length}`); }
      if (d.tags !== undefined) { vals.push(d.tags); sets.push(`tags = $${vals.length}`); }

      if (sets.length) {
        vals.push(auth.manager.id); sets.push(`updated_by = $${vals.length}`);
        sets.push(`updated_by_type = 'manager'`, `updated_at = NOW()`);
        vals.push(productId);
        await client.query(`UPDATE products SET ${sets.join(', ')} WHERE id = $${vals.length}`, vals);
      }

      const variants = [];
      if (Array.isArray(d.variants)) {
        const hasDefault = d.variants.some((item) => Boolean(item.is_default));
        for (let i = 0; i < d.variants.length; i++) {
          const v = d.variants[i];
          const isDef = Boolean(v.is_default) || (!hasDefault && i === 0);
          if (v.id) {
            const vr = await client.query(
              `UPDATE product_variants
               SET barcode = $1, name = $2, cost_price = $3,
                   wholesale_price = $4, selling_price = $5, discount = $6, discount_type = $7,
                   is_default = $8, is_active = $9, sort_order = $10, updated_at = NOW()
               WHERE id = $11 AND product_id = $12
               RETURNING id, barcode, name, cost_price, wholesale_price, selling_price, discount, discount_type, is_default`,
              [v.barcode.trim(), v.name || 'Default', v.cost_price, v.wholesale_price ?? null, v.selling_price, v.discount ?? 0, v.discount_type || 'fixed', isDef, v.is_active, i, v.id, productId]
            );
            if (vr.rows[0]) variants.push(vr.rows[0]);
          } else {
            const vr = await client.query(
              `INSERT INTO product_variants
                 (product_id, barcode, name, cost_price, wholesale_price, selling_price, discount, discount_type, is_default, is_active, sort_order)
               VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
               RETURNING id, barcode, name, cost_price, wholesale_price, selling_price, discount, discount_type, is_default`,
              [productId, v.barcode.trim(), v.name || 'Default', v.cost_price, v.wholesale_price ?? null, v.selling_price, v.discount ?? 0, v.discount_type || 'fixed', isDef, v.is_active, i]
            );
            variants.push(vr.rows[0]);
          }
        }
      }

      const finalP = await client.query(`SELECT id, name, slug, status FROM products WHERE id = $1`, [productId]);
      return { ...finalP.rows[0], variants };
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, branchId: auth.manager.branch_id, module: 'items', action: 'update', entityType: 'products', entityId: updated.id, request });
    return NextResponse.json({ ok: true, message: 'Product updated.', data: updated });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate barcode.' }, { status: 409 });
    if (err?.code === '23502' || err?.code === '23514') return NextResponse.json({ ok: false, error: 'Barcode is required for every product variant.' }, { status: 422 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireManagerPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const res = await query(`UPDATE products SET deleted_at = NOW(), status = 'archived' WHERE slug = $1 AND deleted_at IS NULL RETURNING id, name`, [slug]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, branchId: auth.manager.branch_id, module: 'items', action: 'delete', entityType: 'products', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
