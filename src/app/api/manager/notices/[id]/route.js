import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET(_request, { params }) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_at
       FROM notices WHERE (id::text = $1 OR slug = $1) AND deleted_at IS NULL AND is_published = TRUE LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Notice not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
