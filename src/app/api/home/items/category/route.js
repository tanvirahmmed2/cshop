import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get('limit') || 100);
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(Math.floor(rawLimit), 100) : 100;
    const sort = (searchParams.get('sort') || '').trim().toLowerCase();
    const latest = searchParams.get('latest') === 'true' || searchParams.get('latest') === '1' || sort === 'latest';
    const orderBy = latest ? 'created_at DESC, sort_order ASC, name ASC' : 'sort_order ASC, name ASC';

    const res = await query(
      `SELECT id, parent_id, name, slug, description, image_url, is_featured, is_active, sort_order, created_at
       FROM categories
       WHERE deleted_at IS NULL
       ORDER BY ${orderBy}
       LIMIT $1`,
      [limit]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/items/category/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
