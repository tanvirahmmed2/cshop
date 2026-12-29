import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { z } from 'zod';



const brandCreateSchema = z.object({
  name: z.string().trim().min(2, 'Brand name is required.').max(150),
  website_url: z.string().trim().max(500).optional().or(z.literal('')).nullable(),
  description: z.string().trim().max(2000).optional().or(z.literal('')).nullable(),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().default(0),
});

function paginationMeta(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) };
}

function parsePagination(searchParams, defaultLimit = 20, maxLimit = 200) {
  const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Math.floor(Number(searchParams.get('limit') || defaultLimit)) || defaultLimit));
  return { page, limit, offset: (page - 1) * limit };
}

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('products.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const { page, limit, offset } = parsePagination(searchParams, 50, 200);

    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(name ILIKE $${params.length} OR slug ILIKE $${params.length})`);
    }
    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM brands WHERE ${whereSql}`, params),
      query(
        `SELECT id, name, slug, logo_url, logo_public_id, website_url, description, is_featured, is_active, sort_order, created_at
         FROM brands WHERE ${whereSql}
         ORDER BY sort_order ASC, name ASC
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
    console.error('[api/manager/brands:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('brands.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = brandCreateSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `INSERT INTO brands (name, slug, website_url, description, is_featured, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, name, slug, logo_url, logo_public_id, website_url, description, is_featured, is_active, sort_order, created_at`,
      [d.name, toSlug(d.name), d.website_url || null, d.description || null, d.is_featured, d.is_active, d.sort_order]
    );
    await logManagerActivity({ account: auth.manager, module: 'brands', action: 'create', entityType: 'brands', entityId: res.rows[0].id, description: `Created brand ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Brand saved.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Brand slug already exists.' }, { status: 409 });
    console.error('[api/manager/brands:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireManagerPermission('brands.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Brand id required.' }, { status: 400 });
    const res = await query(`UPDATE brands SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Brand not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'brands', action: 'delete', entityType: 'brands', entityId: id, description: `Deleted brand ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/manager/brands:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
