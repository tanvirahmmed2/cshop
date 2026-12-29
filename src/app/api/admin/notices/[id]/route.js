import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  content: z.string().trim().min(2).max(20000).optional(),
  notice_type: z.enum(['general', 'announcement', 'offer', 'maintenance', 'holiday', 'policy']).optional(),
  is_pinned: z.boolean().optional(),
  is_published: z.boolean().optional(),
  expires_at: z.string().nullable().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_at, updated_at
       FROM notices WHERE (id::text = $1 OR slug = $1) AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Notice not found.' }, { status: 404 });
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
    const { id } = await params;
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
    vals.push(id);
    const res = await query(
      `UPDATE notices SET ${sets.join(', ')} WHERE (id::text = $${vals.length} OR slug = $${vals.length}) AND deleted_at IS NULL
       RETURNING id, title, slug, content, notice_type, is_pinned, is_published, expires_at, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Notice not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'notices', action: 'update', entityType: 'notices', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE notices SET deleted_at = NOW() WHERE (id::text = $1 OR slug = $1)`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
