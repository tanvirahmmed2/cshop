import { NextResponse } from 'next/server';
import { normalizePhone } from '@/lib/phone';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { z } from 'zod';



const SUPPLIER_COLUMNS = `id, company_name, contact_person, email, phone, alt_phone, tax_id,
  address_line_1, address_line_2, city, state, postal_code, country,
  payment_terms_days, opening_balance, current_balance, bank_details,
  notes, is_active, created_at, updated_at`;

function paginationMeta(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) };
}

function parsePagination(searchParams, defaultLimit = 20, maxLimit = 200) {
  const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Math.floor(Number(searchParams.get('limit') || defaultLimit)) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

const supplierCreateSchema = z.object({
  company_name: z.string().trim().min(2, 'Company name is required.').max(200),
  contact_person: z.string().trim().max(150).optional().or(z.literal('')).nullable(),
  email: z.string().trim().email('Invalid email.').optional().or(z.literal('')).nullable(),
  phone: z.string().trim().max(30).optional().or(z.literal('')).nullable(),
  alt_phone: z.string().trim().max(30).optional().or(z.literal('')).nullable(),
  tax_id: z.string().trim().max(80).optional().or(z.literal('')).nullable(),
  address_line_1: z.string().trim().max(255).optional().or(z.literal('')).nullable(),
  address_line_2: z.string().trim().max(255).optional().or(z.literal('')).nullable(),
  city: z.string().trim().max(100).optional().or(z.literal('')).nullable(),
  state: z.string().trim().max(100).optional().or(z.literal('')).nullable(),
  postal_code: z.string().trim().max(30).optional().or(z.literal('')).nullable(),
  country: z.string().trim().max(100).default('Bangladesh'),
  payment_terms_days: z.coerce.number().int().min(0).default(0),
  opening_balance: z.coerce.number().default(0),
  bank_details: z.record(z.string(), z.any()).optional().default({}),
  notes: z.string().trim().max(2000).optional().or(z.literal('')).nullable(),
  is_active: z.boolean().default(true),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const { page, limit, offset } = parsePagination(searchParams, 50, 200);

    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(
        `(company_name ILIKE $${i} OR COALESCE(contact_person,'') ILIKE $${i} OR COALESCE(phone,'') ILIKE $${i} OR COALESCE(email,'') ILIKE $${i} OR COALESCE(city,'') ILIKE $${i})`
      );
    }
    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM suppliers WHERE ${whereSql}`, params),
      query(
        `SELECT ${SUPPLIER_COLUMNS} FROM suppliers
         WHERE ${whereSql}
         ORDER BY company_name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: paginationMeta(page, limit, countRes.rows[0]?.total || 0),
    });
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
    const parsed = supplierCreateSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `INSERT INTO suppliers (
         company_name, contact_person, email, phone, alt_phone, tax_id,
         address_line_1, address_line_2, city, state, postal_code, country,
         payment_terms_days, opening_balance, current_balance, bank_details,
         notes, is_active, created_by, created_by_type
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14,$15::jsonb,$16,$17,$18,'admin')
       RETURNING ${SUPPLIER_COLUMNS}`,
      [
        d.company_name,
        d.contact_person || null,
        d.email || null,
        normalizePhone(d.phone),
        normalizePhone(d.alt_phone),
        d.tax_id || null,
        d.address_line_1 || null,
        d.address_line_2 || null,
        d.city || null,
        d.state || null,
        d.postal_code || null,
        d.country || 'Bangladesh',
        d.payment_terms_days || 0,
        d.opening_balance || 0,
        JSON.stringify(d.bank_details || {}),
        d.notes || null,
        d.is_active,
        auth.admin.id,
      ]
    );
    await logAdminActivity({
      account: auth.admin,
      module: 'suppliers',
      action: 'create',
      entityType: 'suppliers',
      entityId: res.rows[0].id,
      description: `Created supplier ${res.rows[0].company_name}`,
      request,
    });
    return NextResponse.json({ ok: true, message: 'Supplier created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/suppliers:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('suppliers.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Supplier id required.' }, { status: 400 });
    const res = await query(
      `UPDATE suppliers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, company_name`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Supplier not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'suppliers', action: 'delete', entityType: 'suppliers', entityId: id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/suppliers:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
