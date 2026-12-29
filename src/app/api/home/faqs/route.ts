import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET() {
  try {
    const res = await query(
      `SELECT id, slug, category, question, answer, sort_order, is_published, created_at FROM faqs WHERE deleted_at IS NULL ORDER BY sort_order ASC, created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/faqs/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

