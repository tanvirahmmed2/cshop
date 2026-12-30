import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid().nullable().optional().or(z.literal('')),
  share_id: z.string().uuid().nullable().optional().or(z.literal('')),
  branch_id: z.string().uuid().nullable().optional().or(z.literal('')),
  account_target: z.enum(['central', 'branch']).default('central'),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  branch_balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  investment_type: z.enum(['equity', 'capital_injection', 'loan', 'branch_funding', 'reinvestment', 'other']).default('equity'),
  title: z.string().trim().min(2).max(200),
  amount: z.coerce.number().positive(),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  payment_method: z.string().trim().max(30).optional().or(z.literal('')),
  expected_return_rate: z.coerce.number().min(0).optional().or(z.literal('')),
  investment_date: z.string().trim().optional().or(z.literal('')),
  maturity_date: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['pending', 'approved', 'received']).default('received'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['approved', 'received', 'cancelled', 'refunded']),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('investments.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();
    const invType = (sp.get('investment_type') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(i.investment_number ILIKE $${i} OR i.title ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`i.status = $${params.length}`);
    }
    if (invType) {
      params.push(invType);
      clauses.push(`i.investment_type = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, holdersRes, sharesRes, branchesRes, balancesRes, branchBalancesRes, summaryRes] = await Promise.all([
      query(
        `SELECT i.id, i.investment_number, i.shareholder_id, sh.full_name AS shareholder_name,
                i.share_id, s.share_code, i.branch_id, b.name AS branch_name,
                i.balance_id, bal.name AS balance_name,
                i.branch_balance_id, bb_br.name AS branch_balance_name,
                i.investment_type, i.title, i.amount, i.currency, i.payment_method,
                i.expected_return_rate, i.investment_date, i.maturity_date, i.status,
                i.notes, i.created_at
         FROM investments i
         LEFT JOIN shareholders sh ON sh.id = i.shareholder_id
         LEFT JOIN shares s ON s.id = i.share_id
         LEFT JOIN branches b ON b.id = i.branch_id
         LEFT JOIN balances bal ON bal.id = i.balance_id
         LEFT JOIN branch_balances bb ON bb.id = i.branch_balance_id
         LEFT JOIN branches bb_br ON bb_br.id = bb.branch_id
         ${whereSql}
         ORDER BY i.investment_date DESC, i.created_at DESC
         LIMIT 200`,
        params
      ),
      query(`SELECT id, shareholder_code, full_name FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT id, share_code, shareholder_id FROM shares ORDER BY created_at DESC LIMIT 100`),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.currency, bb.current_balance FROM branch_balances bb LEFT JOIN branches b ON b.id = bb.branch_id WHERE bb.is_active = TRUE ORDER BY b.name ASC`),
      query(
        `SELECT COUNT(*)::int AS total_count,
                COALESCE(SUM(amount) FILTER (WHERE status = 'received'), 0)::numeric(16,2) AS received_total,
                COALESCE(SUM(amount) FILTER (WHERE status IN ('pending','approved')), 0)::numeric(16,2) AS pending_total
         FROM investments`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        shareholders: holdersRes.rows,
        shares: sharesRes.rows,
        branches: branchesRes.rows,
        balances: balancesRes.rows,
        branch_balances: branchBalancesRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/investments:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('investments.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      let balanceId = null;
      let branchBalanceId = null;

      if (d.account_target === 'branch' && d.branch_balance_id) {
        branchBalanceId = d.branch_balance_id;
      } else if (d.balance_id) {
        balanceId = d.balance_id;
      } else {
        const defRes = await client.query(`SELECT id FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1`);
        balanceId = defRes.rows[0]?.id || null;
      }

      const invRes = await client.query(
        `INSERT INTO investments
           (investment_number, shareholder_id, share_id, branch_id, balance_id, branch_balance_id,
            investment_type, title, amount, currency, payment_method, expected_return_rate,
            investment_date, maturity_date, status, notes, created_by, created_by_type,
            approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,COALESCE($13::date, CURRENT_DATE),$14::date,$15,$16,$17,'admin',
                 CASE WHEN $15 IN ('approved','received') THEN $17 ELSE NULL END,
                 CASE WHEN $15 IN ('approved','received') THEN 'admin' ELSE NULL END,
                 CASE WHEN $15 IN ('approved','received') THEN NOW() ELSE NULL END)
         RETURNING *`,
        [
          makeCode('INV'),
          d.shareholder_id || null,
          d.share_id || null,
          d.branch_id || null,
          balanceId,
          branchBalanceId,
          d.investment_type,
          d.title,
          d.amount,
          d.currency.toUpperCase(),
          d.payment_method || null,
          d.expected_return_rate === '' || d.expected_return_rate === undefined ? null : Number(d.expected_return_rate),
          d.investment_date || null,
          d.maturity_date || null,
          d.status,
          d.notes || null,
          auth.admin.id,
        ]
      );

      if (d.status === 'received') {
        if (branchBalanceId) {
          await client.query(`SELECT id FROM branch_balances WHERE id = $1 FOR UPDATE`, [branchBalanceId]);
          await client.query(`UPDATE branch_balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [d.amount, branchBalanceId]);
        } else if (balanceId) {
          await client.query(`SELECT id FROM balances WHERE id = $1 FOR UPDATE`, [balanceId]);
          await client.query(`UPDATE balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [d.amount, balanceId]);
        }
        if (d.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_invested = total_invested + $1, current_equity_balance = current_equity_balance + $1, updated_at = NOW() WHERE id = $2`,
            [d.amount, d.shareholder_id]
          );
        }
      }
      return invRes.rows[0];
    });

    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'investments', action: 'create', entityType: 'investments', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Investment recorded.', data: created }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/investments:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('investments.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM investments WHERE id = $1 FOR UPDATE`, [d.id]);
      const cur = curRes.rows[0];
      if (!cur) return null;

      const uRes = await client.query(
        `UPDATE investments
         SET status = $1,
             notes = COALESCE($2, notes),
             approved_by = CASE WHEN $1 IN ('approved','received') THEN $3 ELSE approved_by END,
             approved_by_type = CASE WHEN $1 IN ('approved','received') THEN 'admin' ELSE approved_by_type END,
             approved_at = CASE WHEN $1 IN ('approved','received') AND approved_at IS NULL THEN NOW() ELSE approved_at END,
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [d.status, d.notes !== undefined ? (d.notes || null) : null, auth.admin.id, d.id]
      );

      // Idempotent balance & shareholder credit ONLY when transitioning into 'received'
      if (d.status === 'received' && cur.status !== 'received') {
        if (cur.branch_balance_id) {
          await client.query(`SELECT id FROM branch_balances WHERE id = $1 FOR UPDATE`, [cur.branch_balance_id]);
          await client.query(`UPDATE branch_balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.branch_balance_id]);
        } else if (cur.balance_id) {
          await client.query(`SELECT id FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
          await client.query(`UPDATE balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.balance_id]);
        }
        if (cur.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_invested = total_invested + $1, current_equity_balance = current_equity_balance + $1, updated_at = NOW() WHERE id = $2`,
            [cur.amount, cur.shareholder_id]
          );
        }
      }

      // Reverse strictly when refunding a previously 'received' investment
      if (d.status === 'refunded' && cur.status === 'received') {
        if (cur.branch_balance_id) {
          await client.query(`SELECT id FROM branch_balances WHERE id = $1 FOR UPDATE`, [cur.branch_balance_id]);
          await client.query(`UPDATE branch_balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.branch_balance_id]);
        } else if (cur.balance_id) {
          await client.query(`SELECT id FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
          await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [cur.amount, cur.balance_id]);
        }
        if (cur.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_invested = GREATEST(total_invested - $1, 0), current_equity_balance = current_equity_balance - $1, updated_at = NOW() WHERE id = $2`,
            [cur.amount, cur.shareholder_id]
          );
        }
      }

      return uRes.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Investment not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'investments', action: d.status, entityType: 'investments', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: `Investment marked as ${d.status}.`, data: updated });
  } catch (err) {
    console.error('[api/admin/investments:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
