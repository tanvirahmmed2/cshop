import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET(_request, { params }) {
  try {
    const auth = await requireStaffPermission('purchases.view');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const pRes = await query(
      `SELECT pu.id, pu.purchase_number, pu.reference_no, pu.branch_id, b.name AS branch_name,
              b.phone AS branch_phone, b.email AS branch_email,
              NULLIF(CONCAT_WS(', ', NULLIF(b.address_line_1, ''), NULLIF(b.address_line_2, ''), NULLIF(b.city, ''), NULLIF(b.state, '')), '') AS branch_address,
              pu.supplier_id, s.company_name AS supplier_name, s.phone AS supplier_phone,
              ps.code AS status_code, ps.name AS status_name, pu.purchase_date,
              pu.subtotal, pu.discount_amount, pu.tax_amount, pu.shipping_cost,
              pu.total_amount, pu.paid_amount, pu.due_amount, pu.payment_status, pu.notes, pu.created_at
       FROM purchases pu
       LEFT JOIN branches b ON b.id = pu.branch_id
       LEFT JOIN suppliers s ON s.id = pu.supplier_id
       LEFT JOIN purchase_statuses ps ON ps.id = pu.status_id
       WHERE pu.id = $1 AND pu.branch_id = $2 AND pu.deleted_at IS NULL
       LIMIT 1`,
      [id, branchId]
    );
    const purchase = pRes.rows[0];
    if (!purchase) return NextResponse.json({ ok: false, error: 'Purchase not found.' }, { status: 404 });

    const itemsRes = await query(
      `SELECT pi.id, pi.variant_id, pi.quantity, pi.unit_cost, pi.discount_amount, pi.tax_amount, pi.line_total,
              p.name AS product_name, pv.name AS variant_name, pv.barcode
       FROM purchase_items pi
       LEFT JOIN product_variants pv ON pv.id = pi.variant_id
       LEFT JOIN products p ON p.id = pv.product_id
       WHERE pi.purchase_id = $1`,
      [id]
    );

    return NextResponse.json({ ok: true, data: { ...purchase, items: itemsRes.rows } });
  } catch (err) {
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid purchase id.' }, { status: 400 });
    console.error('[api/staff/purchases/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
