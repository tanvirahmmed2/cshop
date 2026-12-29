import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const schema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(2).max(10000),
  notice_type: z.enum(['general', 'announcement', 'offer', 'maintenance', 'holiday', 'policy']).default('general'),
  is_pinned: z.boolean().default(false),
  is_published: z.boolean().default(true),
  starts_at: z.string().optional(),
  expires_at: z.string().nullable().optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (search) { params.push(`%${search}%`); clauses.push(`(title ILIKE $${params.length} OR content ILIKE $${params.length})`); }
    const res = await query(
      `SELECT id, title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_at, updated_at
       FROM notices WHERE ${clauses.join(' AND ')} ORDER BY is_pinned DESC, created_at DESC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/notices:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const slug = `${toSlug(d.title).slice(0, 160)}-${Date.now().toString(36).slice(-4)}`;
    const res = await query(
      `INSERT INTO notices (title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_by, created_by_type)
       VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::timestamptz, NOW()),$8::timestamptz,$9,'admin')
       RETURNING id, title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_at`,
      [d.title, slug, d.content, d.notice_type, d.is_pinned, d.is_published, d.starts_at || null, d.expires_at || null, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'notices', action: 'create', entityType: 'notices', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Notice created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/notices:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Notice id required.' }, { status: 400 });
    await query(`UPDATE notices SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/notices:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
