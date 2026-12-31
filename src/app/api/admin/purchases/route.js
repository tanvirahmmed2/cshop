import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { emitStockUpdate } from '@/lib/socket/server';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

const createSchema = z.object({
  branch_id: z.string().uuid('Branch is required for stock calculation.'),
  supplier_id: z.string().uuid('Supplier is required.'),
  status_code: z.enum(['draft', 'pending', 'ordered', 'partially_received', 'received']).default('received'),
  reference_no: z.string().trim().max(100).optional().or(z.literal('')),
  purchase_date: z.string().optional(),
  discount_amount: z.coerce.number().min(0).default(0),
  tax_amount: z.coerce.number().min(0).default(0),
  shipping_cost: z.coerce.number().min(0).default(0),
  paid_amount: z.coerce.number().min(0).default(0),
  account_target: z.enum(['central', 'branch']).default('branch'),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  branch_balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  payment_method: z.enum(['cash', 'card', 'bank_transfer', 'mobile_banking', 'bkash', 'nagad', 'rocket', 'check', 'other']).default('cash'),
  notes: z.string().trim().max(2000).optional().or(z.literal('')),
  items: z.array(z.object({
    variant_id: z.string().uuid(),
    quantity: z.coerce.number().int().positive().optional(),
    ordered_quantity: z.coerce.number().int().positive().optional(),
    received_quantity: z.coerce.number().int().min(0).optional(),
    unit_cost: z.coerce.number().min(0),
  })).min(1, 'Select at least one product variant.'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('purchases.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const branchId = (searchParams.get('branch_id') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['pu.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(pu.purchase_number ILIKE $${i} OR COALESCE(pu.reference_no,'') ILIKE $${i} OR s.company_name ILIKE $${i})`);
    }
    if (branchId) { params.push(branchId); clauses.push(`pu.branch_id = $${params.length}`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes, branchesRes, suppliersRes, variantsRes, balancesRes, branchBalancesRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM purchases pu LEFT JOIN suppliers s ON s.id = pu.supplier_id WHERE ${whereSql}`, params),
      query(
        `SELECT pu.id, pu.purchase_number, pu.reference_no, pu.branch_id, b.name AS branch_name,
                pu.supplier_id, s.company_name AS supplier_name, pu.status_id, ps.code AS status_code, ps.name AS status_name,
                pu.purchase_date, pu.subtotal, pu.total_amount, pu.paid_amount, pu.due_amount, pu.payment_status, pu.created_at
         FROM purchases pu
         LEFT JOIN branches b ON b.id = pu.branch_id
         LEFT JOIN suppliers s ON s.id = pu.supplier_id
         LEFT JOIN purchase_statuses ps ON ps.id = pu.status_id
         WHERE ${whereSql}
         ORDER BY pu.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY is_main DESC, name ASC`),
      query(`SELECT id, company_name FROM suppliers WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY company_name ASC`),
      query(
        `SELECT pv.id AS variant_id, pv.product_id, p.name AS product_name, pv.name AS variant_name,
                pv.barcode, pv.cost_price, pv.wholesale_price, pv.selling_price,
                pv.discount, pv.discount_type,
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
                COALESCE((SELECT SUM(s.quantity - s.reserved_quantity)::int FROM product_variant_stocks s WHERE s.variant_id = pv.id), 0) AS available_stock,
                COALESCE((SELECT jsonb_object_agg(s.branch_id::text, (s.quantity - s.reserved_quantity)::int) FROM product_variant_stocks s WHERE s.variant_id = pv.id), '{}'::jsonb) AS branch_stocks
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL
         ORDER BY p.name ASC, pv.is_default DESC`
      ),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.currency, bb.current_balance FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.is_active = TRUE ORDER BY b.name ASC`),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1),
        branches: branchesRes.rows,
        suppliers: suppliersRes.rows,
        variants: variantsRes.rows,
        balances: balancesRes.rows,
        branch_balances: branchBalancesRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/purchases:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('purchases.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const stRes = await client.query(`SELECT id FROM purchase_statuses WHERE code = $1 LIMIT 1`, [d.status_code]);
      const statusId = stRes.rows[0]?.id;
      if (!statusId) {
        const err = new Error(`Purchase status '${d.status_code}' not found.`);
        err.status = 400;
        throw err;
      }

      let subtotal = 0;
      const prepared = [];
      for (const item of d.items) {
        const vRes = await client.query(
          `SELECT id, product_id, barcode, cost_price FROM product_variants WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
          [item.variant_id]
        );
        const variant = vRes.rows[0];
        if (!variant) {
          const err = new Error(`Variant not found: ${item.variant_id}`);
          err.status = 400;
          throw err;
        }
        const qty = Number(item.quantity ?? item.ordered_quantity ?? 0);
        if (qty <= 0) {
          const err = new Error('Item quantity must be positive.');
          err.status = 422;
          throw err;
        }
        const receivedQty = d.status_code === 'received'
          ? (item.received_quantity ?? qty)
          : (item.received_quantity ?? 0);
        const lineTotal = qty * item.unit_cost;
        subtotal += lineTotal;
        prepared.push({ ...variant, ...item, quantity: qty, received_quantity: receivedQty, line_total: lineTotal });
      }

      const totalAmount = Math.max(subtotal - d.discount_amount + d.tax_amount + d.shipping_cost, 0);
      const appliedPaid = Math.min(d.paid_amount, totalAmount);

      // STRICT BALANCE GUARD BEFORE ANY COMMIT
      let targetBranchBal = null;
      let targetCentralBal = null;
      if (appliedPaid > 0) {
        if (d.account_target === 'central' || (!d.branch_balance_id && d.balance_id)) {
          const balRes = d.balance_id
            ? await client.query(`SELECT id, name, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])
            : await client.query(`SELECT id, name, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
          targetCentralBal = balRes.rows[0] || null;
        } else {
          const bbRes = d.branch_balance_id
            ? await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.branch_balance_id])
            : await client.query(`SELECT id, current_balance FROM branch_balances WHERE branch_id = $1 AND currency = 'BDT' AND is_active = TRUE LIMIT 1 FOR UPDATE`, [d.branch_id]);
          targetBranchBal = bbRes.rows[0] || null;
          if (!targetBranchBal) {
            const balRes = await client.query(`SELECT id, name, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
            targetCentralBal = balRes.rows[0] || null;
          }
        }

        const activeBal = targetBranchBal || targetCentralBal;
        if (!activeBal) {
          const err = new Error('No active balance account found to pay this purchase.');
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        const avail = Number(activeBal.current_balance || 0);
        if (appliedPaid > avail) {
          const err = new Error(`Insufficient balance. Available: ৳${avail.toFixed(2)}, Required: ৳${appliedPaid.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          err.available_balance = avail;
          throw err;
        }
      }

      const paymentStatus = appliedPaid >= totalAmount ? 'paid' : appliedPaid > 0 ? 'partial' : 'unpaid';
      const purchaseNumber = makeCode('PUR');

      const pRes = await client.query(
        `INSERT INTO purchases
           (purchase_number, branch_id, supplier_id, status_id, reference_no, purchase_date, received_at,
            subtotal, discount_amount, tax_amount, shipping_cost, total_amount, paid_amount, payment_status, notes, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,COALESCE($6::date, CURRENT_DATE),$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'admin')
         RETURNING id, purchase_number, branch_id, supplier_id, total_amount, paid_amount, due_amount, payment_status`,
        [
          purchaseNumber, d.branch_id, d.supplier_id, statusId, d.reference_no || null, d.purchase_date || null,
          d.status_code === 'received' ? new Date() : null,
          subtotal, d.discount_amount, d.tax_amount, d.shipping_cost, totalAmount, appliedPaid, paymentStatus,
          d.notes || null, auth.admin.id,
        ]
      );
      const purchase = pRes.rows[0];

      const stockChanged = [];
      for (const pi of prepared) {
        await client.query(
          `INSERT INTO purchase_items (purchase_id, product_id, variant_id, quantity, unit_cost, line_total)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [purchase.id, pi.product_id, pi.id, pi.quantity, pi.unit_cost, pi.line_total]
        );
        if (pi.received_quantity > 0) {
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
          const newQty = Number(pi.received_quantity);
          const newCost = Number(pi.unit_cost);
          if (newCost !== oldCost) {
            const newAvgCost = oldQty <= 0
              ? Number(newCost.toFixed(2))
              : Number((((oldQty * oldCost) + (newQty * newCost)) / (oldQty + newQty)).toFixed(2));
            await client.query(
              `UPDATE product_variants SET cost_price = $1, updated_at = NOW() WHERE id = $2`,
              [newAvgCost, pi.id]
            );
          }

          const stkRes = await client.query(
            `SELECT id, quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`,
            [d.branch_id, pi.id]
          );
          const before = stkRes.rows[0]?.quantity || 0;
          const after = before + pi.received_quantity;
          if (stkRes.rows[0]) {
            await client.query(
              `UPDATE product_variant_stocks SET quantity = $1, last_restocked_at = NOW(), updated_at = NOW() WHERE id = $2`,
              [after, stkRes.rows[0].id]
            );
          } else {
            await client.query(
              `INSERT INTO product_variant_stocks (branch_id, variant_id, quantity, last_restocked_at) VALUES ($1,$2,$3,NOW())`,
              [d.branch_id, pi.id, after]
            );
          }
          await client.query(
            `INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, note, created_by, created_by_type)
             VALUES ($1,$2,'purchase_in',$3,$4,$5,$6,'purchase',$7,$8,$9,'admin')`,
            [d.branch_id, pi.id, pi.received_quantity, before, after, pi.unit_cost, purchase.id, `Purchase ${purchase.purchase_number}`, auth.admin.id]
          );
          stockChanged.push({ variant_id: pi.id, barcode: pi.barcode, quantity: after, change: pi.received_quantity });
        }
      }

      const due = Math.max(totalAmount - appliedPaid, 0);
      if (due > 0) {
        await client.query(`UPDATE suppliers SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [due, d.supplier_id]);
      }

      if (appliedPaid > 0) {
        const payRes = await client.query(
          `INSERT INTO purchase_payments (payment_number, purchase_id, branch_id, balance_id, branch_balance_id, supplier_id, payment_method, amount, status, paid_by, paid_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9,'admin') RETURNING id`,
          [makeCode('PPAY'), purchase.id, d.branch_id, targetCentralBal?.id || null, targetBranchBal?.id || null, d.supplier_id, d.payment_method, appliedPaid, auth.admin.id]
        );
        if (targetBranchBal) {
          const before = Number(targetBranchBal.current_balance);
          const after = Number((before - appliedPaid).toFixed(2));
          await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetBranchBal.id]);
          await client.query(
            `INSERT INTO purchase_transactions (transaction_number, purchase_id, purchase_payment_id, branch_id, branch_balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
            [makeCode('PTXN'), purchase.id, payRes.rows[0].id, d.branch_id, targetBranchBal.id, appliedPaid, before, after, `Purchase ${purchase.purchase_number}`, JSON.stringify({ purchase_number: purchase.purchase_number }), auth.admin.id]
          );
        } else {
          const before = Number(targetCentralBal.current_balance);
          const after = Number((before - appliedPaid).toFixed(2));
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, targetCentralBal.id]);
          await client.query(
            `INSERT INTO purchase_transactions (transaction_number, purchase_id, purchase_payment_id, branch_id, balance_id, direction, amount, balance_before, balance_after, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,$4,$5,'debit',$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
            [makeCode('PTXN'), purchase.id, payRes.rows[0].id, d.branch_id, targetCentralBal.id, appliedPaid, before, after, `Purchase ${purchase.purchase_number}`, JSON.stringify({ purchase_number: purchase.purchase_number }), auth.admin.id]
          );
        }
      }

      return { ...purchase, _stockItems: stockChanged };
    });

    const stockItems = created._stockItems || [];
    delete created._stockItems;
    if (stockItems.length > 0) {
      await emitStockUpdate({
        branchId: d.branch_id,
        variantIds: stockItems.map((i) => i.variant_id),
        source: 'admin_purchase',
        items: stockItems,
        meta: { purchaseNumber: created.purchase_number, _origin: globalThis.__cshopInstanceId || null },
      });
    }

    await logAdminActivity({ account: auth.admin, branchId: d.branch_id, module: 'purchases', action: 'create', entityType: 'purchases', entityId: created.id, description: `Created purchase ${created.purchase_number}`, request });
    return NextResponse.json({ ok: true, message: 'Purchase created and branch stock updated.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, available_balance: err.available_balance, error: err.message }, { status: err.status });
    }
    console.error('[api/admin/purchases:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('purchases.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Purchase id required.' }, { status: 400 });
    await query(`UPDATE purchases SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/purchases:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
