import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('products.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT c.id, c.parent_id, p.name AS parent_name, c.name, c.slug, c.description, c.image_url,
              c.is_featured, c.is_active, c.sort_order, c.created_at
       FROM categories c LEFT JOIN categories p ON p.id = c.parent_id
       WHERE c.deleted_at IS NULL ORDER BY c.sort_order ASC, c.name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
