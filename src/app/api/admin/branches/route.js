import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const createSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  address_line_1: z.string().trim().max(255).optional().or(z.literal('')),
  address_line_2: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().max(100).optional().or(z.literal('')),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  postal_code: z.string().trim().max(30).optional().or(z.literal('')),
  country: z.string().trim().max(100).default('Bangladesh'),
  is_main: z.boolean().default(false),
  is_pos_enabled: z.boolean().default(true),
  is_active: z.boolean().default(true),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('branches.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(200, Math.max(1, Math.floor(Number(searchParams.get('limit') || 50)) || 50));
    const offset = (page - 1) * limit;

    const clauses = ['b.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(b.name ILIKE $${i} OR b.code ILIKE $${i} OR COALESCE(b.city,'') ILIKE $${i} OR COALESCE(b.phone,'') ILIKE $${i})`);
    }
    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM branches b WHERE ${whereSql}`, params),
      query(
        `SELECT b.id, b.code, b.name, b.slug, b.email, b.phone, b.address_line_1, b.address_line_2,
                b.city, b.state, b.postal_code, b.country, b.manager_id, m.full_name AS manager_name,
                b.is_main, b.is_pos_enabled, b.is_active, b.created_at, b.updated_at
         FROM branches b
         LEFT JOIN managers m ON m.id = b.manager_id
         WHERE ${whereSql}
         ORDER BY b.is_main DESC, b.name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/branches:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `INSERT INTO branches
         (code, name, slug, email, phone, address_line_1, address_line_2, city, state, postal_code, country, is_main, is_pos_enabled, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id, code, name, slug, email, phone, address_line_1, address_line_2, city, state, postal_code, country, is_main, is_pos_enabled, is_active, created_at`,
      [
        d.code.toUpperCase(),
        d.name,
        toSlug(d.name),
        d.email || null,
        normalizePhone(d.phone),
        d.address_line_1 || null,
        d.address_line_2 || null,
        d.city || null,
        d.state || null,
        d.postal_code || null,
        d.country,
        d.is_main,
        d.is_pos_enabled,
        d.is_active,
      ]
    );
    await logAdminActivity({ account: auth.admin, branchId: res.rows[0].id, module: 'branches', action: 'create', entityType: 'branches', entityId: res.rows[0].id, description: `Created branch ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Branch created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Branch code or slug already exists.' }, { status: 409 });
    console.error('[api/admin/branches:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Branch id required.' }, { status: 400 });

    const res = await query(
      `UPDATE branches SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Branch not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'branches', action: 'delete', entityType: 'branches', entityId: id, description: `Deleted branch ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/branches:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
