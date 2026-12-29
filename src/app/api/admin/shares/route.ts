import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid(),
  branch_id: z.string().uuid().nullable().optional(),
  share_class: z.enum(['founder', 'common', 'preferred', 'silent']).default('common'),
  transaction_type: z.enum(['issuance', 'transfer_in', 'transfer_out', 'buyback', 'bonus', 'split']).default('issuance'),
  quantity: z.coerce.number().positive(),
  unit_price: z.coerce.number().min(0),
  ownership_percentage: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const [rowsRes, holdersRes] = await Promise.all([
      query(
        `SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name, s.branch_id, b.name AS branch_name,
                s.share_class, s.transaction_type, s.quantity, s.unit_price, s.total_value, s.ownership_percentage,
                s.certificate_number, s.status, s.issued_date, s.notes, s.created_at
         FROM shares s
         LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
         LEFT JOIN branches b ON b.id = s.branch_id
         ORDER BY s.created_at DESC LIMIT 100`
      ),
      query(`SELECT id, shareholder_code, full_name FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { shareholders: holdersRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/shares:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const sRes = await client.query(
        `INSERT INTO shares (share_code, shareholder_id, branch_id, share_class, transaction_type, quantity, unit_price, ownership_percentage, certificate_number, status, notes, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active',$10,$11,'admin',NOW())
         RETURNING id, share_code, shareholder_id, share_class, transaction_type, quantity, unit_price, total_value, ownership_percentage, certificate_number, status, issued_date`,
        [makeCode('SHR'), d.shareholder_id, d.branch_id || null, d.share_class, d.transaction_type, d.quantity, d.unit_price, d.ownership_percentage, makeCode('CERT'), d.notes || null, auth.admin.id]
      );
      const deltaQty = ['transfer_out', 'buyback'].includes(d.transaction_type) ? -d.quantity : d.quantity;
      const deltaVal = deltaQty * d.unit_price;
      await client.query(
        `UPDATE shareholders SET total_shares = GREATEST(total_shares + $1, 0), total_invested = GREATEST(total_invested + $2, 0), current_equity_balance = current_equity_balance + $2, updated_at = NOW() WHERE id = $3`,
        [deltaQty, deltaVal, d.shareholder_id]
      );
      return sRes.rows[0];
    });
    await logAdminActivity({ account: auth.admin, module: 'shares', action: 'create', entityType: 'shares', entityId: created.id, request });
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/shares:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
