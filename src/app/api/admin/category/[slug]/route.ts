import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const patchSchema = z.object({
  parent_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(2).max(150).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  meta_title: z.string().trim().max(255).nullable().optional(),
  meta_description: z.string().trim().max(1000).nullable().optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const res = await query(
      `SELECT id, parent_id, name, slug, description, image_url, image_public_id, is_featured, is_active, sort_order, meta_title, meta_description, created_at
       FROM categories WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`,
      [slug]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('categories.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.parent_id !== undefined) { vals.push(d.parent_id || null); sets.push(`parent_id = $${vals.length}`); }
    if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); vals.push(toSlug(d.name)); sets.push(`slug = $${vals.length}`); }
    if (d.description !== undefined) { vals.push(d.description || null); sets.push(`description = $${vals.length}`); }
    if (d.meta_title !== undefined) { vals.push(d.meta_title || null); sets.push(`meta_title = $${vals.length}`); }
    if (d.meta_description !== undefined) { vals.push(d.meta_description || null); sets.push(`meta_description = $${vals.length}`); }
    if (d.is_featured !== undefined) { vals.push(d.is_featured); sets.push(`is_featured = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (d.sort_order !== undefined) { vals.push(d.sort_order); sets.push(`sort_order = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(slug);

    const res = await query(
      `UPDATE categories SET ${sets.join(', ')} WHERE slug = $${vals.length} AND deleted_at IS NULL
       RETURNING id, parent_id, name, slug, description, image_url, image_public_id, is_featured, is_active, sort_order, meta_title, meta_description`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'category', action: 'update', entityType: 'categories', entityId: res.rows[0].id, description: `Updated category ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Category updated.', data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Category slug already exists.' }, { status: 409 });
    console.error('[api/admin/category/[slug]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('categories.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const res = await query(`UPDATE categories SET deleted_at = NOW(), is_active = FALSE WHERE slug = $1 AND deleted_at IS NULL RETURNING id, name`, [slug]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'category', action: 'delete', entityType: 'categories', entityId: res.rows[0].id, description: `Deleted category ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/category/[slug]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
