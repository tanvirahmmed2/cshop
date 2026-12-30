import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  branch_id: z.string().uuid().nullable().optional().or(z.literal('')),
  shareholder_id: z.string().uuid().nullable().optional().or(z.literal('')),
  account_target: z.enum(['central', 'branch']).default('central'),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  branch_balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  withdrawal_type: z.enum(['profit_share', 'dividend', 'owner_draw', 'capital_return', 'branch_cash_out', 'refund', 'other']).default('profit_share'),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().min(3).max(10).default('BDT'),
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
    const auth = await requireAdminPermission('withdrawals.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();
    const wType = (sp.get('withdrawal_type') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(w.withdrawal_number ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i} OR COALESCE(w.reason, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`w.status = $${params.length}`);
    }
    if (wType) {
      params.push(wType);
      clauses.push(`w.withdrawal_type = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, holdersRes, branchesRes, balancesRes, branchBalancesRes, summaryRes] = await Promise.all([
      query(
        `SELECT w.id, w.withdrawal_number, w.branch_id, b.name AS branch_name,
                w.shareholder_id, sh.full_name AS shareholder_name,
                w.balance_id, bal.name AS balance_name,
                w.branch_balance_id, bb_br.name AS branch_balance_name,
                w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status,
                w.reason, w.rejection_reason, w.requested_at, w.approved_at, w.completed_at, w.notes
         FROM withdrawals w
         LEFT JOIN branches b ON b.id = w.branch_id
         LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
         LEFT JOIN balances bal ON bal.id = w.balance_id
         LEFT JOIN branch_balances bb ON bb.id = w.branch_balance_id
         LEFT JOIN branches bb_br ON bb_br.id = bb.branch_id
         ${whereSql}
         ORDER BY w.requested_at DESC
         LIMIT 200`,
        params
      ),
      query(`SELECT id, shareholder_code, full_name, current_equity_balance FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.currency, bb.current_balance FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.is_active = TRUE ORDER BY b.name ASC`),
      query(
        `SELECT COUNT(*)::int AS total_count,
                COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_count,
                COALESCE(SUM(amount) FILTER (WHERE status = 'pending'), 0)::numeric(16,2) AS pending_total,
                COALESCE(SUM(amount) FILTER (WHERE status = 'completed'), 0)::numeric(16,2) AS completed_total
         FROM withdrawals`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        shareholders: holdersRes.rows,
        branches: branchesRes.rows,
        balances: balancesRes.rows,
        branch_balances: branchBalancesRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/withdrawals:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('withdrawals.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    let balanceId = null;
    let branchBalanceId = null;
    if (d.account_target === 'branch' && d.branch_balance_id) {
      branchBalanceId = d.branch_balance_id;
    } else if (d.balance_id) {
      balanceId = d.balance_id;
    } else {
      const defRes = await query(`SELECT id FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1`);
      balanceId = defRes.rows[0]?.id || null;
    }

    const res = await query(
      `INSERT INTO withdrawals
         (withdrawal_number, branch_id, shareholder_id, balance_id, branch_balance_id, requested_by, requested_by_type,
          withdrawal_type, amount, currency, payment_method, status, reason, notes)
       VALUES ($1,$2,$3,$4,$5,$6,'admin',$7,$8,$9,$10,'pending',$11,$12)
       RETURNING *`,
      [
        makeCode('WDR'),
        d.branch_id || null,
        d.shareholder_id || null,
        balanceId,
        branchBalanceId,
        auth.admin.id,
        d.withdrawal_type,
        d.amount,
        d.currency.toUpperCase(),
        d.payment_method || null,
        d.reason || null,
        d.notes || null,
      ]
    );
    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'withdrawals', action: 'create', entityType: 'withdrawals', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Withdrawal request created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/withdrawals:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('withdrawals.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM withdrawals WHERE id = $1 FOR UPDATE`, [d.id]);
      const cur = curRes.rows[0];
      if (!cur) return null;

      const uRes = await client.query(
        `UPDATE withdrawals
         SET status = $1,
             rejection_reason = COALESCE($2, rejection_reason),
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
          await client.query(`SELECT id FROM branch_balances WHERE id = $1 FOR UPDATE`, [cur.branch_balance_id]);
          await client.query(`UPDATE branch_balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.branch_balance_id]);
        } else if (cur.balance_id) {
          await client.query(`SELECT id FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
          await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.balance_id]);
        }
      }
      return uRes.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Withdrawal not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'withdrawals', action: d.status, entityType: 'withdrawals', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: `Withdrawal marked as ${d.status}.`, data: updated });
  } catch (err) {
    console.error('[api/admin/withdrawals:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
