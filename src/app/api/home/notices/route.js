import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get('type') || '').trim();
    const params = [];
    const clauses = [
      'deleted_at IS NULL',
      'is_published = TRUE',
      'starts_at <= NOW()',
      '(expires_at IS NULL OR expires_at > NOW())',
    ];
    if (type) {
      params.push(type);
      clauses.push(`notice_type = $${params.length}`);
    }
    const res = await query(
      `SELECT id, title, slug, content, notice_type, is_pinned, starts_at, expires_at, created_at
       FROM notices
       WHERE ${clauses.join(' AND ')}
       ORDER BY is_pinned DESC, starts_at DESC, created_at DESC
       LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/notices:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
