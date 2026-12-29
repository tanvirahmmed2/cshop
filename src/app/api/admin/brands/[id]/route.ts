import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const patchSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  website_url: z.string().trim().max(500).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.coerce.number().int().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, name, slug, logo_url, logo_public_id, website_url, description, is_featured, is_active, sort_order, created_at
       FROM brands WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Brand not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid brand ID.' }, { status: 400 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('brands.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); vals.push(toSlug(d.name)); sets.push(`slug = $${vals.length}`); }
    if (d.website_url !== undefined) { vals.push(d.website_url || null); sets.push(`website_url = $${vals.length}`); }
    if (d.description !== undefined) { vals.push(d.description || null); sets.push(`description = $${vals.length}`); }
    if (d.is_featured !== undefined) { vals.push(d.is_featured); sets.push(`is_featured = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (d.sort_order !== undefined) { vals.push(d.sort_order); sets.push(`sort_order = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);

    const res = await query(
      `UPDATE brands SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, name, slug, logo_url, logo_public_id, website_url, description, is_featured, is_active, sort_order`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Brand not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'brands', action: 'update', entityType: 'brands', entityId: id, description: `Updated brand ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Brand updated.', data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Brand slug already exists.' }, { status: 409 });
    console.error('[api/admin/brands/[id]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('brands.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(`UPDATE brands SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Brand not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'brands', action: 'delete', entityType: 'brands', entityId: id, description: `Deleted brand ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/brands/[id]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
