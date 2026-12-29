import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdmin } from '@/lib/middlewares/admin';

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(10000),
  color: z.string().trim().max(20).default('#fef08a'),
  is_pinned: z.boolean().default(false),
  reminder_at: z.string().nullable().optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, title, content, color, visibility, is_pinned, reminder_at, created_at, updated_at
       FROM notes
       WHERE owner_id = $1 AND owner_type = 'admin' AND deleted_at IS NULL
       ORDER BY is_pinned DESC, updated_at DESC`,
      [auth.admin.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/notes:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO notes (owner_id, owner_type, title, content, color, visibility, is_pinned, reminder_at)
       VALUES ($1, 'admin', $2, $3, $4, 'private', $5, $6::timestamptz)
       RETURNING id, title, content, color, visibility, is_pinned, reminder_at, created_at, updated_at`,
      [auth.admin.id, d.title, d.content, d.color, d.is_pinned, d.reminder_at || null]
    );
    await logAdminActivity({ account: auth.admin, module: 'notes', action: 'create', entityType: 'notes', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/notes:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Note id required.' }, { status: 400 });
    await query(
      `UPDATE notes SET deleted_at = NOW() WHERE id = $1 AND owner_id = $2 AND owner_type = 'admin' AND deleted_at IS NULL`,
      [id, auth.admin.id]
    );
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/notes:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
