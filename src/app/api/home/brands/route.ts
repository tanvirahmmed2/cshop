import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET() {
  try {
    const res = await query(
      `SELECT id, name, slug, logo_url, website_url, description, is_featured
       FROM brands
       WHERE deleted_at IS NULL AND is_active = TRUE
       ORDER BY is_featured DESC, sort_order ASC, name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[home/brands:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
