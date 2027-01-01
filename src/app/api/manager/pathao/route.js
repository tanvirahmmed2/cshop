import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { normalizePhone } from '@/lib/phone';
import {
  createPathaoOrder,
  getPathaoOrderInfo,
  getPathaoPublicStatus,
} from '@/lib/couriers/pathao';
import {
  deductOrderStock,
  recordOrderPayment,
  restoreOrderStock,
  reverseOrderPayment,
  syncStockAndPurgeCarts,
} from '@/lib/orders/lifecycle';

const postSchema = z.object({
  action: z.enum(['sync', 'dispatch']),
  order_id: z.string().uuid(),
  recipient_city: z.coerce.number().int().positive().optional(),
  recipient_zone: z.coerce.number().int().positive().optional(),
  recipient_area: z.coerce.number().int().positive().optional(),
  item_weight: z.coerce.number().positive().optional(),
  delivery_type: z.coerce.number().int().optional(),
  store_id: z.coerce.number().int().positive().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('orders.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });


    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const courierStatus = (searchParams.get('courier_status') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = [`o.deleted_at IS NULL`, `o.courier_provider = 'pathao'`, `o.branch_id = $1`];
    const params = [branchId];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(o.order_number ILIKE $${i} OR COALESCE(o.courier_consignment_id,'') ILIKE $${i} OR COALESCE(o.courier_tracking_code,'') ILIKE $${i} OR COALESCE(o.customer_name_snapshot,'') ILIKE $${i} OR COALESCE(o.customer_phone_snapshot,'') ILIKE $${i})`);
    }
    if (courierStatus) {
      params.push(courierStatus);
      clauses.push(`COALESCE(o.courier_status, '') = $${params.length}`);
    }
    const whereSql = clauses.join(' AND ');

    const [statsRes, countRes, rowsRes, statusesRes, pendingRes] = await Promise.all([
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE os.code = 'completed')::int AS delivered,
                COUNT(*) FILTER (WHERE os.code = 'returned')::int AS returned,
                COUNT(*) FILTER (WHERE os.code NOT IN ('completed','returned','cancelled'))::int AS in_transit,
                COALESCE(SUM(CASE WHEN o.payment_status <> 'paid' THEN o.due_amount ELSE 0 END), 0) AS total_cod
         FROM orders o
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.deleted_at IS NULL AND o.courier_provider = 'pathao' AND o.branch_id = $1`,
        [branchId]
      ),
      query(`SELECT COUNT(*)::int AS total FROM orders o WHERE ${whereSql}`, params),
      query(
        `SELECT o.id, o.order_number, o.channel, o.customer_name_snapshot, o.customer_phone_snapshot,
                o.shipping_address_snapshot, o.courier_consignment_id, o.courier_tracking_code, o.courier_status,
                o.total_amount, o.paid_amount, o.due_amount, o.payment_status,
                os.code AS status_code, os.name AS status_name, o.shipped_at, o.delivered_at, o.placed_at
         FROM orders o
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE ${whereSql}
         ORDER BY COALESCE(o.shipped_at, o.placed_at) DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(
        `SELECT DISTINCT courier_status FROM orders WHERE deleted_at IS NULL AND courier_provider = 'pathao' AND branch_id = $1 AND courier_status IS NOT NULL ORDER BY courier_status ASC`,
        [branchId]
      ),
      query(
        `SELECT o.id, o.order_number, o.customer_name_snapshot, o.customer_phone_snapshot,
                o.shipping_address_snapshot, o.total_amount, o.paid_amount, o.due_amount, o.payment_status,
                os.code AS status_code, o.placed_at
         FROM orders o
         LEFT JOIN order_statuses os ON os.id = o.status_id
         WHERE o.deleted_at IS NULL
           AND o.branch_id = $1
           AND o.delivery_method = 'courier'
           AND o.courier_consignment_id IS NULL
           AND os.code NOT IN ('completed','cancelled','returned','refunded')
         ORDER BY o.placed_at DESC
         LIMIT 50`,
        [branchId]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
        stats: statsRes.rows[0] || { total: 0, delivered: 0, returned: 0, in_transit: 0, total_cod: 0 },
        statuses: statusesRes.rows.map((r) => r.courier_status),
        pending_orders: pendingRes.rows,
        config: getPathaoPublicStatus(),
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/pathao:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = postSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const actor = { id: auth.manager.id, type: 'manager' };

    if (d.action === 'dispatch') {
      const oRes = await query(
        `SELECT o.*, os.code AS status_code,
                (SELECT COALESCE(SUM(oi.quantity), 1)::int FROM order_items oi WHERE oi.order_id = o.id) AS total_qty
         FROM orders o
         INNER JOIN order_statuses os ON os.id = o.status_id
         WHERE o.id = $1 AND o.deleted_at IS NULL LIMIT 1`,
        [d.order_id]
      );
      const order = oRes.rows[0];
      if (!order) return NextResponse.json({ ok: false, error: 'Order not found.' }, { status: 404 });
      if (order.courier_consignment_id) {
        return NextResponse.json({ ok: false, error: `Already dispatched (${order.courier_provider}: ${order.courier_consignment_id}).` }, { status: 409 });
      }
      const addr = order.shipping_address_snapshot || {};
      const recipientAddress = [addr.address_line_1, addr.address_line_2, addr.state, addr.city].filter(Boolean).join(', ') || 'Bangladesh';
      const codAmount = order.payment_status === 'paid' ? 0 : Math.max(Number(order.total_amount) - Number(order.paid_amount || 0), 0);

      const dispatch = await createPathaoOrder({
        merchantOrderId: order.order_number,
        recipientName: addr.recipient_name || order.customer_name_snapshot || 'Customer',
        recipientPhone: normalizePhone(addr.phone || order.customer_phone_snapshot) || '',
        recipientAddress,
        recipientCity: d.recipient_city || addr.pathao_city_id || 1,
        recipientZone: d.recipient_zone || addr.pathao_zone_id || 1,
        recipientArea: d.recipient_area || addr.pathao_area_id || null,
        deliveryType: d.delivery_type || 48,
        itemQuantity: order.total_qty || 1,
        itemWeight: d.item_weight || 0.5,
        amountToCollect: codAmount,
        itemDescription: `Order ${order.order_number}`,
        specialInstruction: order.customer_note || '',
        storeId: d.store_id || null,
      });

      const updated = await withTransaction(async (client) => {
        const shipSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'shipped' LIMIT 1`);
        const r = await client.query(
          `UPDATE orders
           SET status_id = COALESCE($1, status_id),
               delivery_method = 'courier',
               courier_provider = 'pathao',
               courier_name = 'Pathao',
               courier_consignment_id = $2,
               courier_tracking_code = $3,
               tracking_number = $3,
               courier_status = $4,
               courier_response = $5::jsonb,
               shipped_at = NOW(),
               confirmed_at = COALESCE(confirmed_at, NOW()),
               updated_at = NOW()
           WHERE id = $6
           RETURNING id, order_number, courier_provider, courier_consignment_id, courier_tracking_code, courier_status`,
          [shipSt.rows[0]?.id || null, dispatch.consignment_id, dispatch.tracking_code, dispatch.status, JSON.stringify(dispatch.raw), d.order_id]
        );
        if (shipSt.rows[0]) {
          await client.query(
            `INSERT INTO order_status_history (order_id, from_status_id, to_status_id, changed_by, changed_by_type, note)
             VALUES ($1,$2,$3,$4,'manager',$5)`,
            [d.order_id, order.status_id, shipSt.rows[0].id, actor.id, `Dispatched to Pathao (${dispatch.consignment_id})`]
          );
        }
        return r.rows[0];
      });

      await logManagerActivity({ account: auth.manager, module: 'pathao', action: 'dispatch', entityType: 'orders', entityId: d.order_id, description: `Dispatched ${order.order_number} to Pathao (${dispatch.consignment_id})`, request });
      return NextResponse.json({ ok: true, message: `Dispatched ${order.order_number} to Pathao.`, data: updated });
    }

    const existingRes = await query(
      `SELECT id, order_number, courier_consignment_id FROM orders WHERE id = $1 AND courier_provider = 'pathao' AND deleted_at IS NULL LIMIT 1`,
      [d.order_id]
    );
    const existing = existingRes.rows[0];
    if (!existing || !existing.courier_consignment_id) {
      return NextResponse.json({ ok: false, error: 'Pathao consignment not found for this order.' }, { status: 404 });
    }

    const info = await getPathaoOrderInfo(existing.courier_consignment_id);
    const liveStatus = String(info?.order_status || info?.order_status_slug || '').trim().toLowerCase();
    let changedVariants = [];

    const synced = await withTransaction(async (client) => {
      const oRes = await client.query(
        `SELECT o.*, os.code AS status_code FROM orders o INNER JOIN order_statuses os ON os.id = o.status_id WHERE o.id = $1 FOR UPDATE OF o`,
        [d.order_id]
      );
      const order = oRes.rows[0];
      await client.query(
        `UPDATE orders SET courier_status = COALESCE(NULLIF($1,''), courier_status), courier_response = $2::jsonb, updated_at = NOW() WHERE id = $3`,
        [liveStatus, JSON.stringify(info || {}), d.order_id]
      );

      if (liveStatus.includes('deliver') && order.status_code !== 'completed') {
        const compSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'completed' LIMIT 1`);
        changedVariants = await deductOrderStock(client, order, actor);
        if (order.payment_status !== 'paid') {
          const due = Math.max(Number(order.total_amount) - Number(order.paid_amount || 0), 0);
          if (due > 0) {
            await recordOrderPayment(client, {
              order,
              amount: due,
              paymentMethod: order.payment_method || 'cod',
              provider: 'pathao',
              gatewayRef: `pathao-sync-${order.courier_consignment_id}`,
              gatewayResponse: info,
              actorId: actor.id,
              actorType: 'manager',
              description: `Pathao delivered ${order.order_number}`,
            });
          }
        }
        await client.query(
          `UPDATE orders SET status_id = COALESCE($1, status_id), payment_status = 'paid', paid_amount = total_amount, delivered_at = COALESCE(delivered_at, NOW()), completed_at = COALESCE(completed_at, NOW()), updated_at = NOW() WHERE id = $2`,
          [compSt.rows[0]?.id || null, d.order_id]
        );
      } else if ((liveStatus.includes('return') || liveStatus.includes('cancel')) && order.stock_state !== 'restocked') {
        const retSt = await client.query(`SELECT id FROM order_statuses WHERE code = 'returned' LIMIT 1`);
        await reverseOrderPayment(client, { order, reason: `Pathao ${liveStatus}`, actorId: actor.id, actorType: 'manager' });
        changedVariants = await restoreOrderStock(client, order, actor, `Pathao ${liveStatus}`);
        await client.query(
          `UPDATE orders SET status_id = COALESCE($1, status_id), returned_at = COALESCE(returned_at, NOW()), updated_at = NOW() WHERE id = $2`,
          [retSt.rows[0]?.id || null, d.order_id]
        );
      }

      return { id: order.id, order_number: order.order_number, courier_status: liveStatus || order.courier_status };
    });

    if (changedVariants.length > 0) {
      await syncStockAndPurgeCarts(changedVariants, null, 'manager:pathao:sync');
    }

    await logManagerActivity({ account: auth.manager, module: 'pathao', action: 'sync', entityType: 'orders', entityId: d.order_id, description: `Synced ${existing.order_number}: ${liveStatus || 'unchanged'}`, request });
    return NextResponse.json({ ok: true, message: `Pathao status synced (${liveStatus || 'unchanged'}).`, data: synced });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/manager/pathao:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
