import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(_request, { params }) {
  try {
    const p = await params;
    const key = p?.slug;
    const res = await query(
      `SELECT id, parent_id, name, slug, description, image_url, is_featured, is_active, sort_order, created_at FROM categories WHERE slug = $1 AND deleted_at IS NULL LIMIT 1`,
      [key]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/category/[slug]/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

