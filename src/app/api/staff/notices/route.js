import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, title, slug, content, notice_type, is_pinned, is_published, starts_at, expires_at, created_at
       FROM notices WHERE deleted_at IS NULL AND is_published = TRUE ORDER BY is_pinned DESC, created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
