import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  category: z.string().trim().max(80).optional(),
  question: z.string().trim().min(2).max(255).optional(),
  answer: z.string().trim().min(2).max(10000).optional(),
  sort_order: z.coerce.number().int().optional(),
  is_published: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const res = await query(
      `SELECT id, slug, category, question, answer, sort_order, is_published, view_count, created_at, updated_at
       FROM faqs WHERE (slug = $1 OR id::text = $1) AND deleted_at IS NULL LIMIT 1`,
      [slug]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'FAQ not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) { vals.push(v); sets.push(`${k} = $${vals.length}`); }
    }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(slug);
    const res = await query(
      `UPDATE faqs SET ${sets.join(', ')} WHERE (slug = $${vals.length} OR id::text = $${vals.length}) AND deleted_at IS NULL
       RETURNING id, slug, category, question, answer, sort_order, is_published, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'FAQ not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'faqs', action: 'update', entityType: 'faqs', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { slug } = await params;
    await query(`UPDATE faqs SET deleted_at = NOW() WHERE (slug = $1 OR id::text = $1)`, [slug]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
