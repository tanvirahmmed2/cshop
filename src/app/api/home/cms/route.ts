import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get('slug') || '').trim();
    if (slug) {
      const res = await query(
        `SELECT id, slug, title, content, meta_title, meta_description, updated_at
         FROM cms_pages WHERE slug = $1 AND is_published = TRUE LIMIT 1`,
        [slug]
      );
      if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Page not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, data: res.rows[0] });
    }
    const res = await query(
      `SELECT id, slug, title, updated_at FROM cms_pages WHERE is_published = TRUE ORDER BY title ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[home/cms:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
