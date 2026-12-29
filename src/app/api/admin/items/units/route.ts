import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  type: z.string().trim().min(1).max(40).default('count'),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80).optional(),
  type: z.string().trim().min(1).max(40).optional(),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT id, name, slug, type, created_at, updated_at FROM product_units ORDER BY type ASC, name ASC`);
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/items/units:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO product_units (name, slug, type) VALUES ($1, $2, $3) RETURNING id, name, slug, type, created_at`,
      [d.name, toSlug(d.name), d.type.toLowerCase()]
    );
    await logAdminActivity({ account: auth.admin, module: 'product_units', action: 'create', entityType: 'product_units', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Unit created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Unit slug already exists.' }, { status: 409 });
    console.error('[api/admin/items/units:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); vals.push(toSlug(d.name)); sets.push(`slug = $${vals.length}`); }
    if (d.type !== undefined) { vals.push(d.type.toLowerCase()); sets.push(`type = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(d.id);
    const res = await query(`UPDATE product_units SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, name, slug, type`, vals);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Unit not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Unit slug already exists.' }, { status: 409 });
    console.error('[api/admin/items/units:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('products.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Unit id required.' }, { status: 400 });
    await query(`DELETE FROM product_units WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/items/units:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
