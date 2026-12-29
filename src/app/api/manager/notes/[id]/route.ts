import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().trim().min(1).max(10000).optional(),
  color: z.string().trim().max(20).optional(),
  is_pinned: z.boolean().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, title, content, color, visibility, is_pinned, reminder_at, created_at, updated_at
       FROM notes WHERE id = $1 AND owner_id = $2 AND owner_type = 'manager' AND deleted_at IS NULL LIMIT 1`,
      [id, auth.manager.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Note not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const sets = [];
    const vals = [];
    if (parsed.data.title !== undefined) { vals.push(parsed.data.title); sets.push(`title = $${vals.length}`); }
    if (parsed.data.content !== undefined) { vals.push(parsed.data.content); sets.push(`content = $${vals.length}`); }
    if (parsed.data.color !== undefined) { vals.push(parsed.data.color); sets.push(`color = $${vals.length}`); }
    if (parsed.data.is_pinned !== undefined) { vals.push(parsed.data.is_pinned); sets.push(`is_pinned = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id, auth.manager.id);
    const res = await query(
      `UPDATE notes SET ${sets.join(', ')} WHERE id = $${vals.length - 1} AND owner_id = $${vals.length} AND owner_type = 'manager' AND deleted_at IS NULL RETURNING *`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Note not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE notes SET deleted_at = NOW() WHERE id = $1 AND owner_id = $2 AND owner_type = 'manager'`, [id, auth.manager.id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
