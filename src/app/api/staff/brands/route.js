import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('products.view');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT id, name, slug, logo_url, website_url, is_featured, is_active, sort_order FROM brands WHERE deleted_at IS NULL ORDER BY sort_order ASC, name ASC`);
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
