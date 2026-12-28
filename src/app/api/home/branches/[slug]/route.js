import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(_request, { params }) {
  try {
    const p = await params;
    const key = p?.slug;
    const res = await query(
      `SELECT id, code, name, slug, email, phone, address_line_1, city, state, postal_code, country, is_main, is_warehouse, is_pos_enabled, is_active, created_at FROM branches WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`,
      [key]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/branches/[slug]/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

