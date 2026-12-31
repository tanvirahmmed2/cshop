import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logStaffActivity, requireStaffPermission } from '@/lib/middlewares/staff';
import { emitStockUpdate } from '@/lib/socket/server';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  supplier_id: z.string().uuid(),
  status_code: z.enum(['pending', 'ordered', 'received']).default('received'),
  reference_no: z.string().max(100).optional().or(z.literal('')),
  paid_amount: z.coerce.number().min(0).default(0),
  account_target: z.enum(['branch', 'central']).default('branch'),
  branch_balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  payment_method: z.enum(['cash', 'bank_transfer', 'bkash', 'nagad', 'other']).default('cash'),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive().optional(),
    ordered_quantity: z.coerce.number().int().positive().optional(),
    unit_cost: z.coerce.number().min(0),
  })).min(1),
});

export async function GET() {
  try {
    const auth = await requireStaffPermission('purchases.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });
    const [rowsRes, suppliersRes, variantsRes, bbRes, balRes] = await Promise.all([
      query(
        `SELECT p.id, p.purchase_number, p.branch_id, s.company_name AS supplier_name, ps.name AS status_name,
                p.purchase_date, p.total_amount, p.paid_amount, p.due_amount, p.payment_status, p.created_at
         FROM purchases p
         LEFT JOIN suppliers s ON s.id = p.supplier_id
         LEFT JOIN purchase_statuses ps ON ps.id = p.status_id
         WHERE p.deleted_at IS NULL AND p.branch_id = $1
         ORDER BY p.purchase_date DESC, p.created_at DESC LIMIT 100`,
        [branchId]
      ),
      query(`SELECT id, company_name FROM suppliers WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY company_name ASC`),
      query(
        `SELECT pv.id AS variant_id, p.name AS product_name, pv.name AS variant_name, pv.barcode,
                pv.cost_price, pv.selling_price, pv.discount, pv.discount_type,
                COALESCE(
                  (SELECT pvi.image_url FROM product_variant_images pvi
                   WHERE pvi.variant_id = pv.id
                   ORDER BY pvi.is_primary DESC, pvi.sort_order ASC, pvi.created_at ASC
                   LIMIT 1),
                  (SELECT pvi2.image_url FROM product_variant_images pvi2
                   WHERE pvi2.product_id = pv.product_id
                   ORDER BY pvi2.is_primary DESC, pvi2.sort_order ASC, pvi2.created_at ASC
                   LIMIT 1)
                ) AS image_url,
                ROUND(CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2) AS discount_amount,
                GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0) AS final_price,
                COALESCE((SELECT SUM(s.quantity - s.reserved_quantity)::int FROM product_variant_stocks s WHERE s.variant_id = pv.id AND s.branch_id = $1), 0) AS available_stock
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL
         ORDER BY p.name ASC`,
        [branchId]
      ),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.currency, bb.current_balance FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.branch_id = $1 AND bb.is_active = TRUE ORDER BY bb.currency ASC`, [branchId]),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
    ]);
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        suppliers: suppliersRes.rows,
        variants: variantsRes.rows,
        branch_balances: bbRes.rows,
        balances: balRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaffPermission('purchases.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.staff.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Branch assignment required.' }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const purchase = await withTransaction(async (client) => {
      const stRes = await client.query(`SELECT id FROM purchase_statuses WHERE code = $1 LIMIT 1`, [d.status_code]);
      const statusId = stRes.rows[0]?.id;
      let subtotal = 0;
      const prepared = [];
      for (const it of d.items) {
        const vr = await client.query(`SELECT id, product_id FROM product_variants WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [it.variant_id]);
        if (!vr.rows[0]) { const err = new Error('Variant not found.'); err.status = 400; throw err; }
        const qty = Number(it.quantity ?? it.ordered_quantity ?? 0);
        if (qty <= 0) { const err = new Error('Item quantity must be positive.'); err.status = 422; throw err; }
        subtotal += qty * it.unit_cost;
        prepared.push({ ...vr.rows[0], ...it, quantity: qty, line_total: qty * it.unit_cost });
      }
      const paid = Math.min(d.paid_amount, subtotal);

      // STRICT BALANCE GUARD
      let targetBranchBal = null;
      let targetCentralBal = null;
      if (paid > 0) {
        if (d.account_target === 'central' && d.balance_id) {
          targetCentralBal = (await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])).rows[0] || null;
        } else {
          targetBranchBal = d.branch_balance_id
            ? (await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 AND branch_id = $2 AND is_active = TRUE FOR UPDATE`, [d.branch_balance_id, branchId])).rows[0] || null
            : (await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [branchId])).rows[0] || null;
          if (!targetBranchBal && d.account_target === 'central') {
            targetCentralBal = (await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`)).rows[0] || null;
          }
        }
        const activeBal = targetBranchBal || targetCentralBal;
        if (!activeBal) {
          const err = new Error('No active balance account found for this branch.');
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        const avail = Number(activeBal.current_balance || 0);
        if (paid > avail) {
          const err = new Error(`Insufficient balance. Available: ৳${avail.toFixed(2)}, Required: ৳${paid.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          err.available_balance = avail;
          throw err;
        }
      }

      const pRes = await client.query(
        `INSERT INTO purchases (purchase_number, branch_id, supplier_id, status_id, reference_no, subtotal, total_amount, paid_amount, payment_status, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,'staff') RETURNING *`,
        [makeCode('PUR'), branchId, d.supplier_id, statusId, d.reference_no || null, subtotal, paid, paid >= subtotal ? 'paid' : paid > 0 ? 'partial' : 'unpaid', auth.staff.id]
      );
      const pur = pRes.rows[0];
      const stockChanged = [];
      for (const pi of prepared) {
        const rec = d.status_code === 'received' ? pi.quantity : 0;
        await client.query(`INSERT INTO purchase_items (purchase_id, product_id, variant_id, quantity, unit_cost, line_total) VALUES ($1,$2,$3,$4,$5,$6)`, [pur.id, pi.product_id, pi.id, pi.quantity, pi.unit_cost, pi.line_total]);
        if (rec > 0) {
          const vLockRes = await client.query(
            `SELECT cost_price FROM product_variants WHERE id = $1 FOR UPDATE`,
            [pi.id]
          );
          const oldCost = Number(vLockRes.rows[0]?.cost_price || 0);
          const qtySumRes = await client.query(
            `SELECT COALESCE(SUM(quantity), 0)::int AS total_qty FROM product_variant_stocks WHERE variant_id = $1`,
            [pi.id]
          );
          const oldQty = Math.max(Number(qtySumRes.rows[0]?.total_qty || 0), 0);
          const newCost = Number(pi.unit_cost);
          if (newCost !== oldCost) {
            const newAvgCost = oldQty <= 0
              ? Number(newCost.toFixed(2))
              : Number((((oldQty * oldCost) + (rec * newCost)) / (oldQty + rec)).toFixed(2));
            await client.query(
              `UPDATE product_variants SET cost_price = $1, updated_at = NOW() WHERE id = $2`,
              [newAvgCost, pi.id]
            );
          }

          const stk = await client.query(`SELECT id, quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`, [branchId, pi.id]);
          const before = stk.rows[0]?.quantity || 0;
          if (stk.rows[0]) await client.query(`UPDATE product_variant_stocks SET quantity = $1, last_restocked_at = NOW() WHERE id = $2`, [before + rec, stk.rows[0].id]);
          else await client.query(`INSERT INTO product_variant_stocks (branch_id, variant_id, quantity, last_restocked_at) VALUES ($1,$2,$3,NOW())`, [branchId, pi.id, rec]);
          await client.query(`INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, created_by, created_by_type) VALUES ($1,$2,'purchase_in',$3,$4,$5,$6,'purchase',$7,$8,'staff')`, [branchId, pi.id, rec, before, before + rec, pi.unit_cost, pur.id, auth.staff.id]);
          stockChanged.push({ variant_id: pi.id, quantity: before + rec, change: rec });
        }
      }

      const due = Math.max(subtotal - paid, 0);
      if (due > 0) {
        await client.query(`UPDATE suppliers SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [due, d.supplier_id]);
      }

      if (paid > 0) {
        const payRes = await client.query(
          `INSERT INTO purchase_payments (payment_number, purchase_id, branch_id, balance_id, branch_balance_id, supplier_id, payment_method, amount, status, paid_by, paid_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9,'staff') RETURNING id`,
          [makeCode('PPAY'), pur.id, branchId, targetCentralBal?.id || null, targetBranchBal?.id || null, d.supplier_id, d.payment_method, paid, auth.staff.id]
        );
        if (targetBranchBal) {
          const before = Number(targetBranchBal.current_balance);
          const after = Number((before - paid).toFixed(2));
          await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetBranchBal.id]);
          await client.query(
            `INSERT INTO purchase_transactions (transaction_number, purchase_id, purchase_payment_id, branch_id, branch_balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'staff')`,
            [makeCode('PTXN'), pur.id, payRes.rows[0].id, branchId, targetBranchBal.id, paid, before, after, `Purchase ${pur.purchase_number}`, JSON.stringify({ purchase_number: pur.purchase_number }), auth.staff.id]
          );
        } else {
          const before = Number(targetCentralBal.current_balance);
          const after = Number((before - paid).toFixed(2));
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetCentralBal.id]);
          await client.query(
            `INSERT INTO purchase_transactions (transaction_number, purchase_id, purchase_payment_id, branch_id, balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'staff')`,
            [makeCode('PTXN'), pur.id, payRes.rows[0].id, branchId, targetCentralBal.id, paid, before, after, `Purchase ${pur.purchase_number}`, JSON.stringify({ purchase_number: pur.purchase_number }), auth.staff.id]
          );
        }
      }

      return { ...pur, _stockItems: stockChanged };
    });

    const stockItems = purchase._stockItems || [];
    delete purchase._stockItems;
    if (stockItems.length > 0) {
      await emitStockUpdate({
        branchId,
        variantIds: stockItems.map((i) => i.variant_id),
        source: 'staff_purchase',
        items: stockItems,
        meta: { purchaseNumber: purchase.purchase_number, _origin: globalThis.__cshopInstanceId || null },
      });
    }
    await logStaffActivity({ account: auth.staff, module: 'purchases', action: 'create', entityType: 'purchases', entityId: purchase.id, request });
    return NextResponse.json({ ok: true, message: 'Purchase recorded.', data: purchase }, { status: 201 });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, available_balance: err.available_balance, error: err.message }, { status: err.status });
    }
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
