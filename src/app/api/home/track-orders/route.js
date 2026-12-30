import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const orderNumber = (searchParams.get('order_number') || '').trim();
    const phone = normalizePhone(searchParams.get('phone'));
    if (!orderNumber) {
      return NextResponse.json({ ok: false, error: 'Order number is required.' }, { status: 400 });
    }
    const params = [orderNumber];
    let phoneClause = '';
    if (phone) {
      params.push(phone);
      phoneClause = ` AND RIGHT(REGEXP_REPLACE(COALESCE(o.customer_phone_snapshot, ''), '\\D', '', 'g'), 11) = $${params.length}`;
    }
    const res = await query(
      `SELECT o.order_number, o.channel, o.total_amount, o.paid_amount, o.due_amount,
              o.payment_status, o.courier_name, o.tracking_number, o.placed_at,
              os.code AS status_code, os.name AS status_name, os.color AS status_color,
              b.name AS branch_name
       FROM orders o
       LEFT JOIN order_statuses os ON os.id = o.status_id
       LEFT JOIN branches b ON b.id = o.branch_id
       WHERE o.deleted_at IS NULL AND UPPER(o.order_number) = UPPER($1)${phoneClause}
       LIMIT 1`,
      params
    );
    if (!res.rows[0]) {
      return NextResponse.json({ ok: false, error: 'Order not found. Check your order number and phone.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[home/track-orders:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
