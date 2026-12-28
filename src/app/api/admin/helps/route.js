import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const schema = z.object({
  category: z.string().trim().min(1).max(80).default('general'),
  title: z.string().trim().min(2).max(200),
  summary: z.string().trim().max(1000).optional().or(z.literal('')),
  content: z.string().trim().min(3).max(20000),
  sort_order: z.coerce.number().int().default(0),
  is_published: z.boolean().default(true),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('cms.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (search) { params.push(`%${search}%`); clauses.push(`(title ILIKE $${params.length} OR category ILIKE $${params.length})`); }
    const res = await query(
      `SELECT id, slug, category, title, summary, content, sort_order, is_published, view_count, created_at, updated_at
       FROM helps WHERE ${clauses.join(' AND ')} ORDER BY sort_order ASC, created_at DESC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/helps:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('cms.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const slug = `${toSlug(d.title).slice(0, 140)}-${Date.now().toString(36).slice(-4)}`;
    const res = await query(
      `INSERT INTO helps (slug, category, title, summary, content, sort_order, is_published, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, slug, category, title, summary, content, sort_order, is_published, created_at`,
      [slug, d.category, d.title, d.summary || null, d.content, d.sort_order, d.is_published, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'helps', action: 'create', entityType: 'helps', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Help article created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/helps:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('cms.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Help id required.' }, { status: 400 });
    await query(`UPDATE helps SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/helps:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
