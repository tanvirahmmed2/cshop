import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('reports.view');
    if (!auth.ok) return auth.response;
    if (!auth.staff.branch_id) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const res = await query(
      `SELECT s.id, p.name AS product_name, pv.name AS variant_name, pv.barcode, s.quantity, s.reserved_quantity,
              (s.quantity - s.reserved_quantity)::int AS available_quantity
       FROM product_variant_stocks s
       INNER JOIN product_variants pv ON pv.id = s.variant_id
       INNER JOIN products p ON p.id = pv.product_id
       WHERE s.branch_id = $1 ORDER BY available_quantity ASC`,
      [auth.staff.branch_id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
