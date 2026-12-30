import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  branch_id: z.string().uuid().nullable().optional(),
  shareholder_id: z.string().uuid().nullable().optional(),
  balance_id: z.string().uuid().nullable().optional(),
  branch_balance_id: z.string().uuid().nullable().optional(),
  withdrawal_type: z.enum(['profit_share', 'dividend', 'owner_draw', 'capital_return', 'branch_cash_out', 'refund', 'other']).default('profit_share'),
  amount: z.coerce.number().positive(),
  payment_method: z.string().trim().max(30).optional().or(z.literal('')),
  reason: z.string().trim().max(1000).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['approved', 'rejected', 'processing', 'completed', 'cancelled']),
  rejection_reason: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const status = (new URL(request.url).searchParams.get('status') || '').trim();
    const clauses = [];
    const params = [];
    if (status) { params.push(status); clauses.push(`w.status = $${params.length}`); }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(
      `SELECT w.id, w.withdrawal_number, w.branch_id, b.name AS branch_name, w.shareholder_id, sh.full_name AS shareholder_name,
              w.balance_id, w.branch_balance_id, w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status,
              w.reason, w.rejection_reason, w.requested_at, w.approved_at, w.completed_at, w.notes
       FROM withdrawals w
       LEFT JOIN branches b ON b.id = w.branch_id
       LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
       ${whereSql}
       ORDER BY w.requested_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/withdrawals:GET]', err.message);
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
    const res = await query(
      `INSERT INTO withdrawals (withdrawal_number, branch_id, shareholder_id, balance_id, branch_balance_id, requested_by, requested_by_type, withdrawal_type, amount, payment_method, status, reason, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'admin',$7,$8,$9,'pending',$10,$11)
       RETURNING id, withdrawal_number, amount, currency, withdrawal_type, status, requested_at`,
      [makeCode('WDR'), d.branch_id || null, d.shareholder_id || null, d.balance_id || null, d.branch_balance_id || null, auth.admin.id, d.withdrawal_type, d.amount, d.payment_method || null, d.reason || null, d.notes || null]
    );
    await logAdminActivity({ account: auth.admin, module: 'withdrawals', action: 'create', entityType: 'withdrawals', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/withdrawals:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE`, [d.id]);
      const cur = curRes.rows[0];
      if (!cur) return null;

      const uRes = await client.query(
        `UPDATE withdrawals
         SET status = $1, rejection_reason = COALESCE($2, rejection_reason),
             approved_by = CASE WHEN $1 IN ('approved','completed') THEN $3 ELSE approved_by END,
             approved_by_type = CASE WHEN $1 IN ('approved','completed') THEN 'admin' ELSE approved_by_type END,
             approved_at = CASE WHEN $1 IN ('approved','completed') AND approved_at IS NULL THEN NOW() ELSE approved_at END,
             completed_at = CASE WHEN $1 = 'completed' THEN NOW() ELSE completed_at END,
             updated_at = NOW()
         WHERE id = $4 RETURNING *`,
        [d.status, d.rejection_reason || null, auth.admin.id, d.id]
      );

      // Idempotent balance & shareholder deduction ONLY when transitioning into 'completed'
      if (d.status === 'completed' && cur.status !== 'completed') {
        if (cur.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_withdrawn = total_withdrawn + $1, current_equity_balance = current_equity_balance - $1, updated_at = NOW() WHERE id = $2`,
            [cur.amount, cur.shareholder_id]
          );
        }
        if (cur.branch_balance_id) {
          const bbRes = await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 FOR UPDATE`, [cur.branch_balance_id]);
          if (bbRes.rows[0]) {
            await client.query(`UPDATE branch_balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.branch_balance_id]);
          }
        } else if (cur.balance_id) {
          const bRes = await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
          if (bRes.rows[0]) {
            await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.balance_id]);
          }
        }
      }
      return uRes.rows[0];
    });
    if (!updated) return NextResponse.json({ ok: false, error: 'Withdrawal not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'withdrawals', action: d.status, entityType: 'withdrawals', entityId: d.id, request });
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    console.error('[api/admin/withdrawals:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
