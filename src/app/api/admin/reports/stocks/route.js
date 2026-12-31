import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('reports.view');
    if (!auth.ok) return auth.response;

    const res = await query(
      `SELECT s.id, b.name AS branch_name, p.name AS product_name, pv.name AS variant_name, pv.barcode,
              pv.cost_price, pv.selling_price, s.quantity, s.reserved_quantity,
              (s.quantity - s.reserved_quantity)::int AS available_quantity, s.low_stock_threshold,
              (s.quantity * pv.cost_price) AS stock_value
       FROM product_variant_stocks s
       INNER JOIN branches b ON b.id = s.branch_id
       INNER JOIN product_variants pv ON pv.id = s.variant_id
       INNER JOIN products p ON p.id = pv.product_id
       ORDER BY (s.quantity - s.reserved_quantity) ASC, p.name ASC
       LIMIT 200`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
