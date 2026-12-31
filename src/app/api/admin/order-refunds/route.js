import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { reverseOrderPayment } from '@/lib/orders/lifecycle';

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['processing', 'refunded', 'rejected']),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;

    const status = (new URL(request.url).searchParams.get('status') || '').trim();
    const params = [];
    const where = status ? `WHERE r.status = $1` : '';
    if (status) params.push(status);

    const res = await query(
      `SELECT r.id, r.refund_number, r.order_id, o.order_number, r.branch_id, b.name AS branch_name,
              r.amount, r.currency, r.payment_method, r.status, r.reason, r.notes,
              o.customer_name_snapshot, o.customer_phone_snapshot,
              r.processed_at, r.created_at
       FROM order_refunds r
       LEFT JOIN orders o ON o.id = r.order_id
       LEFT JOIN branches b ON b.id = r.branch_id
       ${where}
       ORDER BY r.created_at DESC
       LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/order-refunds:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const rRes = await client.query(`SELECT * FROM order_refunds WHERE id = $1 FOR UPDATE`, [d.id]);
      const rec = rRes.rows[0];
      if (!rec) return null;

      if (d.status === 'refunded' && rec.status !== 'refunded') {
        const oRes = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [rec.order_id]);
        if (oRes.rows[0]) {
          await reverseOrderPayment(client, {
            order: oRes.rows[0],
            reason: rec.reason || `Manual refund ${rec.refund_number}`,
            actorId: auth.admin.id,
            actorType: 'admin',
          });
        }
      }

      const uRes = await client.query(
        `UPDATE order_refunds
         SET status = $1,
             notes = COALESCE(NULLIF($2, ''), notes),
             processed_by = $3,
             processed_by_type = 'admin',
             processed_at = CASE WHEN $1 IN ('refunded', 'rejected') THEN NOW() ELSE processed_at END,
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [d.status, d.notes || '', auth.admin.id, d.id]
      );
      return uRes.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Refund record not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, branchId: updated.branch_id, module: 'order-refunds', action: d.status, entityType: 'order_refunds', entityId: updated.id, request });
    return NextResponse.json({ ok: true, message: `Refund marked as ${d.status}.`, data: updated });
  } catch (err) {
    console.error('[api/admin/order-refunds:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
