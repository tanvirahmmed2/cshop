import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET(request) {
  try {
    const auth = await requireStaffPermission('products.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const clauses = ['p.deleted_at IS NULL'];
    const params = [branchId];
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(p.name ILIKE $${params.length} OR p.slug ILIKE $${params.length})`);
    }
    const res = await query(
      `SELECT p.id, p.name, p.slug, b.name AS brand_name, c.name AS category_name, u.name AS unit_name, p.status,
              (SELECT COUNT(*)::int FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL) AS variant_count,
              (SELECT MIN(pv.selling_price) FROM product_variants pv WHERE pv.product_id = p.id AND pv.deleted_at IS NULL) AS min_price,
              (SELECT COALESCE(SUM(s.quantity - s.reserved_quantity),0)::int FROM product_variant_stocks s INNER JOIN product_variants pv ON pv.id = s.variant_id WHERE pv.product_id = p.id AND s.branch_id = $1) AS branch_stock
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_units u ON u.id = p.unit_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY p.name ASC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
