import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET(_request, { params }) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const { id } = await params;

    const orderRes = await query(
      `SELECT o.id, o.order_number, o.invoice_number, o.channel, b.name AS branch_name,
              b.phone AS branch_phone, b.email AS branch_email,
              NULLIF(CONCAT_WS(', ', NULLIF(b.address_line_1, ''), NULLIF(b.address_line_2, ''), NULLIF(b.city, ''), NULLIF(b.state, '')), '') AS branch_address,
              os.code AS status_code, os.name AS status_name,
              o.customer_name_snapshot, o.customer_phone_snapshot, o.customer_email_snapshot,
              o.shipping_address_snapshot, o.subtotal, o.discount_amount, o.tax_amount,
              o.shipping_charge, o.total_amount, o.paid_amount, o.change_amount, o.due_amount,
              o.payment_method, o.payment_status, o.courier_provider, o.courier_name,
              o.courier_consignment_id, o.courier_tracking_code, o.tracking_number, o.placed_at
       FROM orders o
       LEFT JOIN branches b ON b.id = o.branch_id
       LEFT JOIN order_statuses os ON os.id = o.status_id
       WHERE o.id = $1
         AND o.deleted_at IS NULL
         AND (o.user_id = $2 OR o.customer_id IN (SELECT id FROM customers WHERE user_id = $2))
       LIMIT 1`,
      [id, auth.user.id]
    );
    const order = orderRes.rows[0];
    if (!order) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });

    const itemsRes = await query(
      `SELECT oi.id, oi.quantity, oi.unit_price, oi.discount_amount, oi.line_total,
              p.name AS product_name_snapshot, pv.name AS variant_name_snapshot
       FROM order_items oi
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN product_variants pv ON pv.id = oi.variant_id
       WHERE oi.order_id = $1
       ORDER BY oi.created_at ASC`,
      [id]
    );

    return NextResponse.json({ ok: true, data: { ...order, items: itemsRes.rows } });
  } catch (err) {
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid order id.' }, { status: 400 });
    console.error('[api/user/orders/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
