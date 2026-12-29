import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  supplier_code: z.string().trim().max(40).optional(),
  company_name: z.string().trim().min(2).max(200).optional(),
  contact_person: z.string().trim().max(150).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(30).nullable().optional(),
  address_line_1: z.string().trim().max(255).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  is_active: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, supplier_code, company_name, contact_person, email, phone, address_line_1, city, opening_balance, current_balance, notes, is_active, created_at
       FROM suppliers WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.supplier_code !== undefined) { vals.push(d.supplier_code); sets.push(`supplier_code = $${vals.length}`); }
    if (d.company_name !== undefined) { vals.push(d.company_name); sets.push(`company_name = $${vals.length}`); }
    if (d.contact_person !== undefined) { vals.push(d.contact_person || null); sets.push(`contact_person = $${vals.length}`); }
    if (d.email !== undefined) { vals.push(d.email || null); sets.push(`email = $${vals.length}`); }
    if (d.phone !== undefined) { vals.push(d.phone || null); sets.push(`phone = $${vals.length}`); }
    if (d.address_line_1 !== undefined) { vals.push(d.address_line_1 || null); sets.push(`address_line_1 = $${vals.length}`); }
    if (d.city !== undefined) { vals.push(d.city || null); sets.push(`city = $${vals.length}`); }
    if (d.notes !== undefined) { vals.push(d.notes || null); sets.push(`notes = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);
    const res = await query(
      `UPDATE suppliers SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, supplier_code, company_name, contact_person, email, phone, city, is_active`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'suppliers', action: 'update', entityType: 'suppliers', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/suppliers/[id]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE suppliers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/suppliers/[id]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
