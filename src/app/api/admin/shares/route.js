import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid(),
  branch_id: z.string().uuid().nullable().optional().or(z.literal('')),
  share_class: z.enum(['founder', 'common', 'preferred', 'silent']).default('common'),
  transaction_type: z.enum(['issuance', 'transfer_in', 'transfer_out', 'buyback', 'bonus', 'split']).default('issuance'),
  quantity: z.coerce.number().positive(),
  unit_price: z.coerce.number().min(0),
  ownership_percentage: z.coerce.number().min(0).max(100).default(0),
  issued_date: z.string().trim().optional().or(z.literal('')),
  maturity_date: z.string().trim().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['active', 'transferred', 'redeemed', 'cancelled']).optional(),
  maturity_date: z.string().trim().nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();
    const shareClass = (sp.get('share_class') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(s.share_code ILIKE $${i} OR COALESCE(s.certificate_number, '') ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`s.status = $${params.length}`);
    }
    if (shareClass) {
      params.push(shareClass);
      clauses.push(`s.share_class = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, holdersRes, branchesRes, summaryRes] = await Promise.all([
      query(
        `SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name,
                sh.shareholder_code, s.branch_id, b.name AS branch_name,
                s.share_class, s.transaction_type, s.quantity, s.unit_price, s.total_value,
                s.ownership_percentage, s.certificate_number, s.status, s.issued_date,
                s.maturity_date, s.notes, s.created_at
         FROM shares s
         LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
         LEFT JOIN branches b ON b.id = s.branch_id
         ${whereSql}
         ORDER BY s.issued_date DESC, s.created_at DESC
         LIMIT 200`,
        params
      ),
      query(`SELECT id, shareholder_code, full_name, ownership_percentage FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
      query(
        `SELECT COUNT(*)::int AS total_entries,
                COALESCE(SUM(CASE WHEN transaction_type IN ('transfer_out','buyback') THEN -quantity ELSE quantity END) FILTER (WHERE status = 'active'), 0)::numeric(14,2) AS net_shares,
                COALESCE(SUM(CASE WHEN transaction_type IN ('transfer_out','buyback') THEN -total_value ELSE total_value END) FILTER (WHERE status = 'active'), 0)::numeric(16,2) AS total_value
         FROM shares`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        shareholders: holdersRes.rows,
        branches: branchesRes.rows,
        summary: summaryRes.rows[0],
      },
    });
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
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const sRes = await client.query(
        `INSERT INTO shares
           (share_code, shareholder_id, branch_id, share_class, transaction_type, quantity, unit_price, ownership_percentage, certificate_number, status, issued_date, maturity_date, notes, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active',COALESCE($10::date, CURRENT_DATE),$11::date,$12,$13,'admin',NOW())
         RETURNING *`,
        [
          makeCode('SHR'),
          d.shareholder_id,
          d.branch_id || null,
          d.share_class,
          d.transaction_type,
          d.quantity,
          d.unit_price,
          d.ownership_percentage,
          makeCode('CERT'),
          d.issued_date || null,
          d.maturity_date || null,
          d.notes || null,
          auth.admin.id,
        ]
      );
      const isOut = ['transfer_out', 'buyback'].includes(d.transaction_type);
      const deltaQty = isOut ? -d.quantity : d.quantity;
      const deltaVal = deltaQty * d.unit_price;
      await client.query(
        `UPDATE shareholders
         SET total_shares = GREATEST(total_shares + $1, 0),
             total_invested = GREATEST(total_invested + $2, 0),
             current_equity_balance = current_equity_balance + $2,
             ownership_percentage = CASE WHEN $3 > 0 THEN $3 ELSE ownership_percentage END,
             updated_at = NOW()
         WHERE id = $4`,
        [deltaQty, deltaVal, d.ownership_percentage, d.shareholder_id]
      );
      return sRes.rows[0];
    });

    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'shares', action: 'create', entityType: 'shares', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Share record created.', data: created }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/shares:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const sets = ['updated_at = NOW()'];
    const vals = [];
    if (d.status !== undefined) { vals.push(d.status); sets.push(`status = $${vals.length}`); }
    if (d.maturity_date !== undefined) { vals.push(d.maturity_date || null); sets.push(`maturity_date = $${vals.length}::date`); }
    if (d.notes !== undefined) { vals.push(d.notes || null); sets.push(`notes = $${vals.length}`); }
    vals.push(d.id);

    const res = await query(`UPDATE shares SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Share record not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'shares', action: 'update', entityType: 'shares', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Share updated.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/shares:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
