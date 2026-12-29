import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManagerPermission('reports.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT s.id, p.name AS product_name, pv.name AS variant_name, pv.barcode, s.quantity, s.reserved_quantity,
              (s.quantity - s.reserved_quantity)::int AS available_quantity, (s.quantity * pv.cost_price) AS stock_value
       FROM product_variant_stocks s
       INNER JOIN product_variants pv ON pv.id = s.variant_id
       INNER JOIN products p ON p.id = pv.product_id
       WHERE s.branch_id = $1 ORDER BY available_quantity ASC`,
      [auth.manager.branch_id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
