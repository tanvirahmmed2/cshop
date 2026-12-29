import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  supplier_code: z.string().trim().max(40).optional().or(z.literal('')),
  company_name: z.string().trim().min(2).max(200),
  contact_person: z.string().trim().max(150).optional().or(z.literal('')),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  address_line_1: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  opening_balance: z.coerce.number().default(0),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
  is_active: z.boolean().default(true),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(company_name ILIKE $${i} OR COALESCE(contact_person,'') ILIKE $${i} OR COALESCE(phone,'') ILIKE $${i} OR COALESCE(supplier_code,'') ILIKE $${i})`);
    }
    const res = await query(
      `SELECT id, supplier_code, company_name, contact_person, email, phone, address_line_1, city,
              opening_balance, current_balance, notes, is_active, created_at
       FROM suppliers WHERE ${clauses.join(' AND ')}
       ORDER BY company_name ASC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/suppliers:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const code = d.supplier_code || `SUP-${Date.now().toString(36).toUpperCase().slice(-5)}`;
    const res = await query(
      `INSERT INTO suppliers (supplier_code, company_name, contact_person, email, phone, address_line_1, city, opening_balance, current_balance, notes, is_active, created_by, created_by_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8,$9,$10,$11,'admin')
       RETURNING id, supplier_code, company_name, contact_person, email, phone, city, opening_balance, current_balance, is_active, created_at`,
      [code, d.company_name, d.contact_person || null, d.email || null, d.phone || null, d.address_line_1 || null, d.city || null, d.opening_balance, d.notes || null, d.is_active, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'suppliers', action: 'create', entityType: 'suppliers', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Supplier created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Supplier code already exists.' }, { status: 409 });
    console.error('[api/admin/suppliers:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Supplier id required.' }, { status: 400 });
    await query(`UPDATE suppliers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/suppliers:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
