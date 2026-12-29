import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const schema = z.object({
  category: z.string().trim().min(1).max(80).default('general'),
  question: z.string().trim().min(3).max(255),
  answer: z.string().trim().min(3).max(10000),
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
    if (search) { params.push(`%${search}%`); clauses.push(`(question ILIKE $${params.length} OR category ILIKE $${params.length})`); }
    const res = await query(
      `SELECT id, slug, category, question, answer, sort_order, is_published, view_count, created_at, updated_at
       FROM faqs WHERE ${clauses.join(' AND ')} ORDER BY sort_order ASC, created_at DESC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/faqs:GET]', err.message);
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
    const slug = `${toSlug(d.question).slice(0, 140)}-${Date.now().toString(36).slice(-4)}`;
    const res = await query(
      `INSERT INTO faqs (slug, category, question, answer, sort_order, is_published, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, slug, category, question, answer, sort_order, is_published, created_at`,
      [slug, d.category, d.question, d.answer, d.sort_order, d.is_published, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'faqs', action: 'create', entityType: 'faqs', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'FAQ created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/faqs:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('cms.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'FAQ id required.' }, { status: 400 });
    await query(`UPDATE faqs SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/faqs:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
