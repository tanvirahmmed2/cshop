import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const patchSchema = z.object({
  code: z.string().trim().min(2).max(30).optional(),
  name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(30).nullable().optional(),
  address_line_1: z.string().trim().max(255).nullable().optional(),
  address_line_2: z.string().trim().max(255).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  postal_code: z.string().trim().max(30).nullable().optional(),
  country: z.string().trim().max(100).optional(),
  is_main: z.boolean().optional(),
  is_pos_enabled: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('branches.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, code, name, slug, email, phone, address_line_1, address_line_2, city, state, postal_code, country, manager_id, is_main, is_pos_enabled, is_active, created_at, updated_at
       FROM branches WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Branch not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid branch ID.' }, { status: 400 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.code !== undefined) { vals.push(d.code.toUpperCase()); sets.push(`code = $${vals.length}`); }
    if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); vals.push(toSlug(d.name)); sets.push(`slug = $${vals.length}`); }
    if (d.email !== undefined) { vals.push(d.email || null); sets.push(`email = $${vals.length}`); }
    if (d.phone !== undefined) { vals.push(normalizePhone(d.phone)); sets.push(`phone = $${vals.length}`); }
    if (d.address_line_1 !== undefined) { vals.push(d.address_line_1 || null); sets.push(`address_line_1 = $${vals.length}`); }
    if (d.address_line_2 !== undefined) { vals.push(d.address_line_2 || null); sets.push(`address_line_2 = $${vals.length}`); }
    if (d.city !== undefined) { vals.push(d.city || null); sets.push(`city = $${vals.length}`); }
    if (d.state !== undefined) { vals.push(d.state || null); sets.push(`state = $${vals.length}`); }
    if (d.postal_code !== undefined) { vals.push(d.postal_code || null); sets.push(`postal_code = $${vals.length}`); }
    if (d.country !== undefined) { vals.push(d.country); sets.push(`country = $${vals.length}`); }
    if (d.is_main !== undefined) { vals.push(d.is_main); sets.push(`is_main = $${vals.length}`); }
    if (d.is_pos_enabled !== undefined) { vals.push(d.is_pos_enabled); sets.push(`is_pos_enabled = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);

    const res = await query(
      `UPDATE branches SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, code, name, slug, email, phone, address_line_1, address_line_2, city, state, postal_code, country, is_main, is_pos_enabled, is_active`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Branch not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, branchId: id, module: 'branches', action: 'update', entityType: 'branches', entityId: id, description: `Updated branch ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Branch updated.', data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Branch code or slug already exists.' }, { status: 409 });
    console.error('[api/admin/branches/[id]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(`UPDATE branches SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Branch not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'branches', action: 'delete', entityType: 'branches', entityId: id, description: `Deleted branch ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/branches/[id]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
