import { query } from '@/lib/database/db';
import { emitStockUpdate } from '@/lib/socket/server';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function getOrderItems(client, orderId) {
  const res = await client.query(
    `SELECT oi.id, oi.product_id, oi.variant_id, oi.quantity, oi.unit_price, oi.discount_amount, oi.line_total,
            pv.cost_price, pv.name AS variant_name, p.name AS product_name
     FROM order_items oi
     INNER JOIN product_variants pv ON pv.id = oi.variant_id
     INNER JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = $1
     ORDER BY oi.created_at ASC`,
    [orderId]
  );
  return res.rows;
}

export async function reserveOrderStock(client, order, actor = { id: null, type: 'system' }) {
  if (order.stock_state === 'reserved' || order.stock_state === 'deducted') return [];
  const items = await getOrderItems(client, order.id);
  const changed = [];

  for (const item of items) {
    const stRes = await client.query(
      `SELECT id, quantity, reserved_quantity FROM product_variant_stocks
       WHERE variant_id = $1 FOR UPDATE`,
      [item.variant_id]
    );
    const st = stRes.rows[0];
    const available = st ? Number(st.quantity) - Number(st.reserved_quantity) : 0;
    if (!st || available < Number(item.quantity)) {
      const err = new Error(`Insufficient stock for "${item.product_name}" (available: ${available}).`);
      err.status = 409;
      err.code = 'INSUFFICIENT_STOCK';
      throw err;
    }

    const nextReserved = Number(st.reserved_quantity) + Number(item.quantity);
    await client.query(
      `UPDATE product_variant_stocks SET reserved_quantity = $1, updated_at = NOW() WHERE id = $2`,
      [nextReserved, st.id]
    );
    await client.query(
      `INSERT INTO stock_movements
         (variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
       VALUES ($1,'reservation',$2,$3,$4,$5,'order',$6,$7,$8,$9)`,
      [item.variant_id, -item.quantity, st.quantity, st.quantity, item.cost_price || 0, order.id, `Reserved for ${order.order_number}`, actor.id || null, actor.type || 'system']
    );
    changed.push(item.variant_id);
  }

  await client.query(`UPDATE orders SET stock_state = 'reserved', updated_at = NOW() WHERE id = $1`, [order.id]);
  return changed;
}

export async function deductOrderStock(client, order, actor = { id: null, type: 'system' }) {
  if (order.stock_state === 'deducted') return [];
  const items = await getOrderItems(client, order.id);
  const changed = [];

  for (const item of items) {
    const stRes = await client.query(
      `SELECT id, quantity, reserved_quantity FROM product_variant_stocks
       WHERE variant_id = $1 FOR UPDATE`,
      [item.variant_id]
    );
    const st = stRes.rows[0];
    if (!st) {
      const err = new Error(`Stock record missing for "${item.product_name}".`);
      err.status = 409;
      throw err;
    }

    const qty = Number(item.quantity);
    let nextQty = Number(st.quantity);
    let nextReserved = Number(st.reserved_quantity);

    if (order.stock_state === 'reserved') {
      nextReserved = Math.max(nextReserved - qty, 0);
      nextQty = Math.max(nextQty - qty, 0);
    } else {
      const available = nextQty - nextReserved;
      if (available < qty) {
        const err = new Error(`Insufficient stock for "${item.product_name}" (available: ${available}).`);
        err.status = 409;
        err.code = 'INSUFFICIENT_STOCK';
        throw err;
      }
      nextQty -= qty;
    }

    await client.query(
      `UPDATE product_variant_stocks SET quantity = $1, reserved_quantity = $2, updated_at = NOW() WHERE id = $3`,
      [nextQty, nextReserved, st.id]
    );
    await client.query(
      `INSERT INTO stock_movements
         (variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
       VALUES ($1,'sale_out',$2,$3,$4,$5,'order',$6,$7,$8,$9)`,
      [item.variant_id, -qty, st.quantity, nextQty, item.cost_price || 0, order.id, `Deducted for ${order.order_number}`, actor.id || null, actor.type || 'system']
    );
    changed.push(item.variant_id);
  }

  await client.query(`UPDATE orders SET stock_state = 'deducted', updated_at = NOW() WHERE id = $1`, [order.id]);
  return changed;
}

export async function restoreOrderStock(client, order, actor = { id: null, type: 'system' }, reason = 'Order return/cancel') {
  if (order.stock_state === 'restocked' || order.stock_state === 'none') return [];
  const items = await getOrderItems(client, order.id);
  const changed = [];

  for (const item of items) {
    const stRes = await client.query(
      `SELECT id, quantity, reserved_quantity FROM product_variant_stocks
       WHERE variant_id = $1 FOR UPDATE`,
      [item.variant_id]
    );
    const st = stRes.rows[0];
    if (!st) continue;

    const qty = Number(item.quantity);
    let nextQty = Number(st.quantity);
    let nextReserved = Number(st.reserved_quantity);
    let movementType = 'return_in';
    let qtyChange = qty;

    if (order.stock_state === 'reserved') {
      nextReserved = Math.max(nextReserved - qty, 0);
      movementType = 'reservation_release';
      qtyChange = 0;
    } else if (order.stock_state === 'deducted') {
      nextQty += qty;
    }

    await client.query(
      `UPDATE product_variant_stocks SET quantity = $1, reserved_quantity = $2, updated_at = NOW() WHERE id = $3`,
      [nextQty, nextReserved, st.id]
    );
    await client.query(
      `INSERT INTO stock_movements
         (variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
       VALUES ($1,$2,$3,$4,$5,$6,'order',$7,$8,$9,$10)`,
      [item.variant_id, movementType, qtyChange, st.quantity, nextQty, item.cost_price || 0, order.id, `${reason} (${order.order_number})`, actor.id || null, actor.type || 'system']
    );
    changed.push(item.variant_id);
  }

  await client.query(`UPDATE orders SET stock_state = 'restocked', updated_at = NOW() WHERE id = $1`, [order.id]);
  return changed;
}

export async function recordOrderPayment(client, {
  order,
  amount,
  paymentMethod = 'cod',
  provider = null,
  gatewayRef = null,
  gatewayResponse = null,
  actorId = null,
  actorType = 'system',
  description = null,
}) {
  const payAmount = Number(Number(amount || 0).toFixed(2));
  if (payAmount <= 0) return null;

  if (gatewayRef) {
    const dup = await client.query(
      `SELECT id FROM payments WHERE order_id = $1 AND gateway_reference = $2 AND reference_type = 'order' LIMIT 1`,
      [order.id, gatewayRef]
    );
    if (dup.rows[0]) return dup.rows[0];
  }

  const balanceRes = await client.query(
    `SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`
  );
  const balance = balanceRes.rows[0] || null;
  if (!balance) {
    throw new Error('No active central balance account configured.');
  }

  const safeMethod = [
    'cash', 'card', 'bank_transfer', 'mobile_banking',
    'bkash', 'nagad', 'rocket', 'sslcommerz', 'paystation',
    'cod', 'stripe', 'check', 'store_credit', 'other',
  ].includes(paymentMethod) ? paymentMethod : 'other';

  const payRes = await client.query(
    `INSERT INTO payments
       (payment_number, order_id, balance_id, user_id, customer_id,
        direction, reference_type, payment_method, payment_provider, amount, status,
        gateway_reference, gateway_response, received_or_paid_by, received_or_paid_by_type, paid_at)
     VALUES ($1,$2,$3,$4,$5,'inflow','order',$6,$7,$8,'completed',$9,$10::jsonb,$11,$12,NOW())
     RETURNING id, payment_number, amount, status`,
    [
      makeCode('PAY'),
      order.id,
      balance.id,
      order.user_id || null,
      order.customer_id || null,
      safeMethod,
      provider,
      payAmount,
      gatewayRef,
      gatewayResponse ? JSON.stringify(gatewayResponse) : null,
      actorId,
      actorType,
    ]
  );
  const payment = payRes.rows[0];

  const before = Number(balance.current_balance);
  const after = Number((before + payAmount).toFixed(2));
  await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balance.id]);
  await client.query(
    `INSERT INTO transactions
       (transaction_number, order_id, balance_id, payment_id,
        transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
     VALUES ($1,$2,$3,$4,'order_payment','credit',$5,$6,$7,$8,$9,$10)`,
    [makeCode('TXN'), order.id, balance.id, payment.id, payAmount, before, after, description || `Order payment ${order.order_number}`, actorId, actorType]
  );

  // Record undistributed sale profit (NEVER auto-allocates to wallets)
  await recordOrderProfit(client, order, { id: actorId, type: actorType });

  return payment;
}

export async function recordOrderProfit(client, order, actor = { id: null, type: 'system' }) {
  if (!order?.id) return null;
  const dup = await client.query(`SELECT id FROM profits WHERE order_id = $1 LIMIT 1`, [order.id]);
  if (dup.rows[0]) return dup.rows[0];

  const itemsRes = await client.query(
    `SELECT COALESCE(SUM(oi.line_total), 0)::numeric(16,2) AS sale_total,
            COALESCE(SUM(oi.quantity * COALESCE(pv.cost_price, 0)), 0)::numeric(16,2) AS purchase_total
     FROM order_items oi
     LEFT JOIN product_variants pv ON pv.id = oi.variant_id
     WHERE oi.order_id = $1`,
    [order.id]
  );
  const saleTotal = Number(itemsRes.rows[0]?.sale_total || 0);
  const purchaseTotal = Number(itemsRes.rows[0]?.purchase_total || 0);
  const netProfit = Number((saleTotal - purchaseTotal).toFixed(2));
  const retained = Math.max(netProfit, 0);
  const safeActorType = ['admin', 'manager', 'staff', 'system'].includes(actor?.type) ? actor.type : 'system';

  const ins = await client.query(
    `INSERT INTO profits
       (profit_code, order_id, period_type, period_start, period_end,
        total_revenue, total_cost_of_goods, total_expenses, other_income, tax_amount,
        currency, distribution_status, distributed_amount, retained_amount, notes,
        calculated_by, calculated_by_type, approved_by, approved_by_type, approved_at)
     VALUES ($1,$2,'order',CURRENT_DATE,CURRENT_DATE,$3,$4,0,0,0,'BDT','undistributed',0,$5,$6,$7,$8,$7,$8,NOW())
     ON CONFLICT (order_id) WHERE order_id IS NOT NULL DO NOTHING
     RETURNING id`,
    [
      makeCode('PRF'),
      order.id,
      saleTotal,
      purchaseTotal,
      retained,
      `Sale profit for ${order.order_number || order.id}`,
      actor?.id || null,
      safeActorType,
    ]
  );
  return ins.rows[0] || null;
}

export async function reverseOrderPayment(client, { order, reason = 'Order returned', actorId = null, actorType = 'system' }) {
  const paidRes = await client.query(
    `SELECT id, balance_id, user_id, customer_id, payment_method, payment_provider, amount
     FROM payments
     WHERE order_id = $1 AND reference_type = 'order' AND direction = 'inflow' AND status = 'completed'
     FOR UPDATE`,
    [order.id]
  );
  if (paidRes.rowCount === 0) {
    await client.query(
      `UPDATE orders SET payment_status = CASE WHEN paid_amount > 0 THEN 'refunded' ELSE 'unpaid' END, paid_amount = 0, updated_at = NOW() WHERE id = $1`,
      [order.id]
    );
    return [];
  }

  const refunds = [];
  for (const p of paidRes.rows) {
    const amt = Number(p.amount);
    await client.query(`UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE id = $1`, [p.id]);

    const refRes = await client.query(
      `INSERT INTO payments
         (payment_number, order_id, balance_id, user_id, customer_id,
          direction, reference_type, payment_method, payment_provider, amount, status, notes, received_or_paid_by, received_or_paid_by_type, paid_at)
       VALUES ($1,$2,$3,$4,$5,'outflow','order_refund',$6,$7,$8,'completed',$9,$10,$11,NOW())
       RETURNING id`,
      [makeCode('RFD'), order.id, p.balance_id, p.user_id, p.customer_id, p.payment_method, p.payment_provider, amt, `${reason} (${order.order_number})`, actorId, actorType]
    );
    const refundPaymentId = refRes.rows[0].id;

    if (p.balance_id) {
      const bRes = await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [p.balance_id]);
      if (bRes.rows[0]) {
        const before = Number(bRes.rows[0].current_balance);
        const after = Math.max(Number((before - amt).toFixed(2)), 0);
        await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, p.balance_id]);
        await client.query(
          `INSERT INTO transactions
             (transaction_number, order_id, balance_id, payment_id,
              transaction_type, direction, amount, balance_before, balance_after, description, created_by, created_by_type)
           VALUES ($1,$2,$3,$4,'order_refund','debit',$5,$6,$7,$8,$9,$10)`,
          [makeCode('TXN'), order.id, p.balance_id, refundPaymentId, amt, before, after, `${reason} (${order.order_number})`, actorId, actorType]
        );
      }
    }
    refunds.push(refundPaymentId);
  }

  await client.query(
    `UPDATE orders SET payment_status = 'refunded', paid_amount = 0, updated_at = NOW() WHERE id = $1`,
    [order.id]
  );
  return refunds;
}

export async function syncStockAndPurgeCarts(variantIds = [], source = 'system') {
  const uniqueIds = Array.from(new Set((variantIds || []).filter(Boolean)));
  if (uniqueIds.length === 0) return;

  try {
    const stockRes = await query(
      `SELECT pv.id AS variant_id, pv.product_id, pv.name AS variant_name, p.name AS product_name,
              COALESCE(SUM(s.quantity - s.reserved_quantity), 0)::int AS available_stock
       FROM product_variants pv
       INNER JOIN products p ON p.id = pv.product_id
       LEFT JOIN product_variant_stocks s ON s.variant_id = pv.id
       WHERE pv.id = ANY($1::uuid[])
       GROUP BY pv.id, pv.product_id, pv.name, p.name`,
      [uniqueIds]
    );

    const items = stockRes.rows.map((r) => ({
      variant_id: r.variant_id,
      product_id: r.product_id,
      available_stock: Number(r.available_stock || 0),
    }));

    const outOfStockIds = items.filter((i) => i.available_stock <= 0).map((i) => i.variant_id);
    if (outOfStockIds.length > 0) {
      await query(`DELETE FROM cart_items WHERE variant_id = ANY($1::uuid[])`, [outOfStockIds]).catch(() => {});
    }

    await emitStockUpdate({
      variantIds: uniqueIds,
      source,
      items,
    });
  } catch (err) {
    console.warn('[orders/lifecycle] syncStockAndPurgeCarts error:', err.message);
  }
}
