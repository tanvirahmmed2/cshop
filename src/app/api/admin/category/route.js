import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(150),
  parent_id: z.string().uuid().nullable().optional(),
  description: z.string().trim().max(2000).optional().or(z.literal('')),
  meta_title: z.string().trim().max(255).optional().or(z.literal('')),
  meta_description: z.string().trim().max(1000).optional().or(z.literal('')),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  sort_order: z.coerce.number().int().default(0),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('products.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(200, Math.max(1, Math.floor(Number(searchParams.get('limit') || 50)) || 50));
    const offset = (page - 1) * limit;

    const clauses = ['c.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(c.name ILIKE $${params.length} OR c.slug ILIKE $${params.length})`);
    }
    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM categories c WHERE ${whereSql}`, params),
      query(
        `SELECT c.id, c.parent_id, p.name AS parent_name, c.name, c.slug, c.description,
                c.image_url, c.image_public_id, c.is_featured, c.is_active, c.sort_order,
                c.meta_title, c.meta_description, c.created_at
         FROM categories c
         LEFT JOIN categories p ON p.id = c.parent_id
         WHERE ${whereSql}
         ORDER BY c.sort_order ASC, c.name ASC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/category:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('categories.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `INSERT INTO categories (parent_id, name, slug, description, meta_title, meta_description, is_featured, is_active, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING id, parent_id, name, slug, description, image_url, image_public_id, is_featured, is_active, sort_order, meta_title, meta_description, created_at`,
      [d.parent_id || null, d.name, toSlug(d.name), d.description || null, d.meta_title || null, d.meta_description || null, d.is_featured, d.is_active, d.sort_order]
    );
    await logAdminActivity({ account: auth.admin, module: 'category', action: 'create', entityType: 'categories', entityId: res.rows[0].id, description: `Created category ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, message: 'Category saved.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Category slug already exists.' }, { status: 409 });
    console.error('[api/admin/category:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('categories.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Category id required.' }, { status: 400 });
    const res = await query(`UPDATE categories SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Category not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'category', action: 'delete', entityType: 'categories', entityId: id, description: `Deleted category ${res.rows[0].name}`, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/category:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
