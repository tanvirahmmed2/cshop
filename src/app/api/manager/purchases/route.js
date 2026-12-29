import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';
import { emitStockUpdate } from '@/lib/socket/server';

function makeCode(prefix) { return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`; }

const createSchema = z.object({
  supplier_id: z.string().uuid(),
  status_code: z.enum(['pending', 'ordered', 'received']).default('received'),
  reference_no: z.string().max(100).optional().or(z.literal('')),
  paid_amount: z.coerce.number().min(0).default(0),
  payment_method: z.enum(['cash', 'bank_transfer', 'bkash', 'nagad', 'other']).default('cash'),
  items: z.array(z.object({ variant_id: z.string().uuid(), quantity: z.coerce.number().int().positive().optional(), ordered_quantity: z.coerce.number().int().positive().optional(), unit_cost: z.coerce.number().min(0) })).min(1),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('purchases.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    const [rowsRes, suppliersRes, variantsRes] = await Promise.all([
      query(
        `SELECT pu.id, pu.purchase_number, s.company_name AS supplier_name, ps.name AS status_name,
                pu.purchase_date, pu.total_amount, pu.paid_amount, pu.due_amount, pu.payment_status
         FROM purchases pu
         LEFT JOIN suppliers s ON s.id = pu.supplier_id
         LEFT JOIN purchase_statuses ps ON ps.id = pu.status_id
         WHERE pu.branch_id = $1 AND pu.deleted_at IS NULL
         ORDER BY pu.created_at DESC LIMIT 100`,
        [branchId]
      ),
      query(`SELECT id, company_name FROM suppliers WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY company_name ASC`),
      query(`SELECT pv.id AS variant_id, p.name AS product_name, pv.name AS variant_name, pv.barcode, pv.cost_price FROM product_variants pv INNER JOIN products p ON p.id = pv.product_id WHERE pv.deleted_at IS NULL AND p.deleted_at IS NULL ORDER BY p.name ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { suppliers: suppliersRes.rows, variants: variantsRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('purchases.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 400 });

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
        if (!vr.rows[0]) throw new Error('Variant not found.');
        const qty = Number(it.quantity ?? it.ordered_quantity ?? 0);
        if (qty <= 0) throw new Error('Item quantity must be positive.');
        subtotal += qty * it.unit_cost;
        prepared.push({ ...vr.rows[0], ...it, quantity: qty, line_total: qty * it.unit_cost });
      }
      const paid = Math.min(d.paid_amount, subtotal);
      const pRes = await client.query(
        `INSERT INTO purchases (purchase_number, branch_id, supplier_id, status_id, reference_no, subtotal, total_amount, paid_amount, payment_status, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,'manager') RETURNING *`,
        [makeCode('PUR'), branchId, d.supplier_id, statusId, d.reference_no || null, subtotal, paid, paid >= subtotal ? 'paid' : paid > 0 ? 'partial' : 'unpaid', auth.manager.id]
      );
      const pur = pRes.rows[0];
      const stockChanged = [];
      for (const pi of prepared) {
        const rec = d.status_code === 'received' ? pi.quantity : 0;
        await client.query(`INSERT INTO purchase_items (purchase_id, product_id, variant_id, quantity, unit_cost, line_total) VALUES ($1,$2,$3,$4,$5,$6)`, [pur.id, pi.product_id, pi.id, pi.quantity, pi.unit_cost, pi.line_total]);
        if (rec > 0) {
          const stk = await client.query(`SELECT id, quantity FROM product_variant_stocks WHERE branch_id = $1 AND variant_id = $2 FOR UPDATE`, [branchId, pi.id]);
          const before = stk.rows[0]?.quantity || 0;
          if (stk.rows[0]) await client.query(`UPDATE product_variant_stocks SET quantity = $1, last_restocked_at = NOW() WHERE id = $2`, [before + rec, stk.rows[0].id]);
          else await client.query(`INSERT INTO product_variant_stocks (branch_id, variant_id, quantity, last_restocked_at) VALUES ($1,$2,$3,NOW())`, [branchId, pi.id, rec]);
          await client.query(`INSERT INTO stock_movements (branch_id, variant_id, movement_type, quantity_change, quantity_before, quantity_after, unit_cost, reference_type, reference_id, created_by, created_by_type) VALUES ($1,$2,'purchase_in',$3,$4,$5,$6,'purchase',$7,$8,'manager')`, [branchId, pi.id, rec, before, before + rec, pi.unit_cost, pur.id, auth.manager.id]);
          stockChanged.push({ variant_id: pi.id, quantity: before + rec, change: rec });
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
        source: 'manager_purchase',
        items: stockItems,
        meta: { purchaseNumber: purchase.purchase_number, _origin: globalThis.__cshopInstanceId || null },
      });
    }
    await logManagerActivity({ account: auth.manager, module: 'purchases', action: 'create', entityType: 'purchases', entityId: purchase.id, request });
    return NextResponse.json({ ok: true, data: purchase }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
