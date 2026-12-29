import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET(_request, { params }) {
  try {
    const auth = await requireStaffPermission('products.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const { slug } = await params;

    const pRes = await query(
      `SELECT p.id, p.name, p.slug, p.short_description, p.description, p.status,
              b.name AS brand_name, c.name AS category_name, u.name AS unit_name
       FROM products p
       LEFT JOIN brands b ON b.id = p.brand_id
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_units u ON u.id = p.unit_id
       WHERE p.slug = $1 AND p.deleted_at IS NULL LIMIT 1`,
      [slug]
    );
    if (!pRes.rows[0]) return NextResponse.json({ ok: false, error: 'Product not found.' }, { status: 404 });
    const vRes = await query(
      `SELECT pv.id, pv.name, pv.sku, pv.barcode, pv.selling_price, pv.wholesale_price,
              COALESCE(s.quantity - s.reserved_quantity, 0)::int AS branch_stock
       FROM product_variants pv
       LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id AND s.branch_id = $2
       WHERE pv.product_id = $1 AND pv.deleted_at IS NULL
       ORDER BY pv.is_default DESC, pv.sort_order ASC`,
      [pRes.rows[0].id, branchId]
    );
    return NextResponse.json({ ok: true, data: { ...pRes.rows[0], variants: vRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
