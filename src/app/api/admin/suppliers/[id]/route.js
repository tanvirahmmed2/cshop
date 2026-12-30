import { NextResponse } from 'next/server';
import { normalizePhone } from '@/lib/phone';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { z } from 'zod';



const SUPPLIER_COLUMNS = `id, company_name, contact_person, email, phone, alt_phone, tax_id,
  address_line_1, address_line_2, city, state, postal_code, country,
  payment_terms_days, opening_balance, current_balance, bank_details,
  notes, is_active, created_at, updated_at`;

const supplierPatchSchema = z.object({
  company_name: z.string().trim().min(2).max(200).optional(),
  contact_person: z.string().trim().max(150).nullable().optional().or(z.literal('')),
  email: z.string().trim().email('Invalid email.').nullable().optional().or(z.literal('')),
  phone: z.string().trim().max(30).nullable().optional().or(z.literal('')),
  alt_phone: z.string().trim().max(30).nullable().optional().or(z.literal('')),
  tax_id: z.string().trim().max(80).nullable().optional().or(z.literal('')),
  address_line_1: z.string().trim().max(255).nullable().optional().or(z.literal('')),
  address_line_2: z.string().trim().max(255).nullable().optional().or(z.literal('')),
  city: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  state: z.string().trim().max(100).nullable().optional().or(z.literal('')),
  postal_code: z.string().trim().max(30).nullable().optional().or(z.literal('')),
  country: z.string().trim().max(100).optional(),
  payment_terms_days: z.coerce.number().int().min(0).optional(),
  opening_balance: z.coerce.number().optional(),
  bank_details: z.record(z.string(), z.any()).optional(),
  notes: z.string().trim().max(2000).nullable().optional().or(z.literal('')),
  is_active: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT ${SUPPLIER_COLUMNS} FROM suppliers WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid supplier ID.' }, { status: 400 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = supplierPatchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    const nullableFields = [
      'contact_person', 'email', 'phone', 'alt_phone', 'tax_id',
      'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'notes',
    ];
    if (d.company_name !== undefined) { vals.push(d.company_name); sets.push(`company_name = $${vals.length}`); }
    for (const key of nullableFields) {
      if (d[key] !== undefined) {
        vals.push(key === 'phone' || key === 'alt_phone' ? normalizePhone(d[key]) : (d[key] || null));
        sets.push(`${key} = $${vals.length}`);
      }
    }
    if (d.country !== undefined) { vals.push(d.country || 'Bangladesh'); sets.push(`country = $${vals.length}`); }
    if (d.payment_terms_days !== undefined) { vals.push(d.payment_terms_days); sets.push(`payment_terms_days = $${vals.length}`); }
    if (d.opening_balance !== undefined) { vals.push(d.opening_balance); sets.push(`opening_balance = $${vals.length}`); }
    if (d.bank_details !== undefined) { vals.push(JSON.stringify(d.bank_details || {})); sets.push(`bank_details = $${vals.length}::jsonb`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);

    const res = await query(
      `UPDATE suppliers SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING ${SUPPLIER_COLUMNS}`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'suppliers', action: 'update', entityType: 'suppliers', entityId: id, request });
    return NextResponse.json({ ok: true, message: 'Supplier updated.', data: res.rows[0] });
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
    const res = await query(
      `UPDATE suppliers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'suppliers', action: 'delete', entityType: 'suppliers', entityId: id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/suppliers/[id]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
