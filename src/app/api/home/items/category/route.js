import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET() {
  try {
    const res = await query(
      `SELECT id, parent_id, name, slug, description, image_url, is_featured, is_active, sort_order, created_at FROM categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, name ASC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/category/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

