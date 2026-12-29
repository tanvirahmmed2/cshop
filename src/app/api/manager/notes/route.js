import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

const createSchema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(10000),
  color: z.string().trim().max(20).default('#fef08a'),
  is_pinned: z.boolean().default(false),
});

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, title, content, color, visibility, is_pinned, reminder_at, created_at, updated_at
       FROM notes WHERE owner_id = $1 AND owner_type = 'manager' AND deleted_at IS NULL
       ORDER BY is_pinned DESC, updated_at DESC`,
      [auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO notes (branch_id, owner_id, owner_type, title, content, color, visibility, is_pinned)
       VALUES ($1, $2, 'manager', $3, $4, $5, 'private', $6)
       RETURNING id, title, content, color, visibility, is_pinned, created_at, updated_at`,
      [auth.manager.branch_id, auth.manager.id, d.title, d.content, d.color, d.is_pinned]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Note id required.' }, { status: 400 });
    await query(
      `UPDATE notes SET deleted_at = NOW() WHERE id = $1 AND owner_id = $2 AND owner_type = 'manager' AND deleted_at IS NULL`,
      [id, auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
