import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid('Select a shareholder.'),
  wallet_id: z.string().uuid('Select the shareholder wallet.'),
  wallet_source: z.literal('profit', { message: 'Shareholders can withdraw only from available wallet profit.' }).default('profit'),
  balance_id: z.string().uuid('Select a balance account.'),
  amount: z.coerce.number().positive('Withdrawal amount must be greater than zero.'),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  payment_method: z.string().trim().max(30).optional().or(z.literal('')),
  reason: z.string().trim().max(1000).optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
  complete_now: z.boolean().optional().default(true),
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
    const sourceFilter = (sp.get('wallet_source') || '').trim();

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
    if (sourceFilter && ['investment', 'profit'].includes(sourceFilter)) {
      params.push(sourceFilter);
      clauses.push(`w.wallet_source = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    // Ensure every active shareholder has a wallet row before returning dropdown options
    await query(
      `INSERT INTO shareholder_wallets (shareholder_id)
       SELECT id FROM shareholders WHERE deleted_at IS NULL
       ON CONFLICT (shareholder_id) DO NOTHING`
    );

    const [rowsRes, holdersRes, balancesRes, summaryRes] = await Promise.all([
      query(
        `SELECT w.id, w.withdrawal_number, w.branch_id, b.name AS branch_name,
                w.shareholder_id, sh.full_name AS shareholder_name,
                w.wallet_id, w.wallet_source,
                w.balance_id, bal.name AS balance_name,
                w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status,
                w.reason, w.rejection_reason, w.requested_at, w.approved_at, w.completed_at, w.notes
         FROM withdrawals w
         LEFT JOIN branches b ON b.id = w.branch_id
         LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
         LEFT JOIN balances bal ON bal.id = w.balance_id
         ${whereSql}
         ORDER BY w.requested_at DESC
         LIMIT 200`,
        params
      ),
      query(
        `SELECT sh.id, sh.shareholder_code, sh.full_name,
                wl.id AS wallet_id,
                COALESCE(wl.total_invested, 0)::numeric(16,2) AS total_invested,
                COALESCE(wl.total_invested_withdrawn, 0)::numeric(16,2) AS total_invested_withdrawn,
                COALESCE(wl.available_investment, 0)::numeric(16,2) AS available_investment,
                COALESCE(wl.total_profit_earned, 0)::numeric(16,2) AS total_profit_earned,
                COALESCE(wl.total_profit_withdrawn, 0)::numeric(16,2) AS total_profit_withdrawn,
                COALESCE(wl.available_profit, 0)::numeric(16,2) AS available_profit,
                COALESCE(wl.total_withdrawn, 0)::numeric(16,2) AS total_withdrawn,
                COALESCE(wl.current_balance, 0)::numeric(16,2) AS wallet_balance
         FROM shareholders sh
         INNER JOIN shareholder_wallets wl ON wl.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL
         ORDER BY sh.full_name ASC`
      ),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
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
        balances: balancesRes.rows,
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
    const withdrawalType = d.wallet_source === 'investment' ? 'capital_return' : 'profit_share';

    const created = await withTransaction(async (client) => {
      // Lock wallet and verify ownership + bucket balance
      const wRes = await client.query(
        `SELECT * FROM shareholder_wallets WHERE id = $1 AND shareholder_id = $2 FOR UPDATE`,
        [d.wallet_id, d.shareholder_id]
      );
      const wallet = wRes.rows[0];
      if (!wallet) {
        const err = new Error('Selected wallet does not belong to this shareholder.');
        err.status = 404;
        throw err;
      }

      const bucketAvail = d.wallet_source === 'investment'
        ? Number(wallet.available_investment ?? (Number(wallet.total_invested) - Number(wallet.total_invested_withdrawn)))
        : Number(wallet.available_profit ?? (Number(wallet.total_profit_earned) - Number(wallet.total_profit_withdrawn)));

      if (d.amount > bucketAvail + 0.009) {
        const err = new Error(`Insufficient wallet ${d.wallet_source} balance. Available: ৳${Math.max(bucketAvail, 0).toFixed(2)}.`);
        err.status = 400;
        err.code = 'INSUFFICIENT_WALLET_BALANCE';
        throw err;
      }

      // Lock company balance account
      const bRes = await client.query(
        `SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`,
        [d.balance_id]
      );
      const balance = bRes.rows[0];
      if (!balance) {
        const err = new Error('Selected balance account not found or inactive.');
        err.status = 404;
        throw err;
      }
      const availBal = Number(balance.current_balance || 0);
      if (d.amount > availBal + 0.009) {
        const err = new Error(`Insufficient company balance. Available: ৳${availBal.toFixed(2)}.`);
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const status = d.complete_now ? 'completed' : 'pending';
      const wdrRes = await client.query(
        `INSERT INTO withdrawals
           (withdrawal_number, shareholder_id, wallet_id, wallet_source, balance_id, requested_by, requested_by_type,
            withdrawal_type, amount, currency, payment_method, status, reason, notes,
            approved_by, approved_by_type, approved_at, completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,'admin',$7,$8,$9,$10,$11,$12,$13,
                 CASE WHEN $11 = 'completed' THEN $6 ELSE NULL END,
                 CASE WHEN $11 = 'completed' THEN 'admin' ELSE NULL END,
                 CASE WHEN $11 = 'completed' THEN NOW() ELSE NULL END,
                 CASE WHEN $11 = 'completed' THEN NOW() ELSE NULL END)
         RETURNING *`,
        [
          makeCode('WDR'), d.shareholder_id, d.wallet_id, d.wallet_source, d.balance_id,
          auth.admin.id, withdrawalType, d.amount, d.currency.toUpperCase(), d.payment_method || null, status,
          d.reason || null, d.notes || null,
        ]
      );
      const withdrawal = wdrRes.rows[0];

      if (d.complete_now) {
        await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [d.amount, d.balance_id]);

        const wBefore = Number(wallet.current_balance);
        const wAfter = Number((wBefore - d.amount).toFixed(2));
        if (d.wallet_source === 'investment') {
          await client.query(
            `UPDATE shareholder_wallets
             SET total_invested_withdrawn = total_invested_withdrawn + $1,
                 total_withdrawn = total_withdrawn + $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [d.amount, d.wallet_id]
          );
        } else {
          await client.query(
            `UPDATE shareholder_wallets
             SET total_profit_withdrawn = total_profit_withdrawn + $1,
                 total_withdrawn = total_withdrawn + $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [d.amount, d.wallet_id]
          );
        }

        await client.query(
          `INSERT INTO shareholder_wallet_transactions
             (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
           VALUES ($1,$2,$3,'withdrawal',$4,'debit',$5,$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
          [
            makeCode('WTXN'), d.wallet_id, d.shareholder_id, withdrawal.id, d.amount, wBefore, wAfter,
            d.currency.toUpperCase(), `Withdrawal (${d.wallet_source}) ${withdrawal.withdrawal_number}`,
            JSON.stringify({ withdrawal_number: withdrawal.withdrawal_number, wallet_source: d.wallet_source, balance_id: d.balance_id }),
            auth.admin.id,
          ]
        );
      }

      return withdrawal;
    });

    await logAdminActivity({ account: auth.admin, module: 'withdrawals', action: d.complete_now ? 'complete' : 'create', entityType: 'withdrawals', entityId: created.id, request });
    return NextResponse.json({
      ok: true,
      message: d.complete_now ? `Withdrawal completed from wallet (${d.wallet_source}) and company balance.` : 'Withdrawal request created.',
      data: created,
    }, { status: 201 });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    }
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

      const amt = Number(cur.amount);

      if (d.status === 'completed' && cur.status !== 'completed') {
        const source = cur.wallet_source || (cur.withdrawal_type === 'capital_return' ? 'investment' : 'profit');
        let lockedWallet = null;
        if (cur.wallet_id || cur.shareholder_id) {
          const wRes = cur.wallet_id
            ? await client.query(`SELECT * FROM shareholder_wallets WHERE id = $1 FOR UPDATE`, [cur.wallet_id])
            : await client.query(`SELECT * FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`, [cur.shareholder_id]);
          lockedWallet = wRes.rows[0];
          if (!lockedWallet) {
            const err = new Error('Shareholder wallet not found.');
            err.status = 404;
            throw err;
          }
          const bucketAvail = source === 'investment'
            ? Number(lockedWallet.available_investment)
            : Number(lockedWallet.available_profit);
          if (amt > bucketAvail + 0.009) {
            const err = new Error(`Insufficient wallet ${source} balance. Available: ৳${Math.max(bucketAvail, 0).toFixed(2)}.`);
            err.status = 400;
            err.code = 'INSUFFICIENT_WALLET_BALANCE';
            throw err;
          }
        }

        if (!cur.balance_id) {
          const err = new Error('Withdrawal has no target balance account.');
          err.status = 400;
          throw err;
        }
        const bRes = await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
        if (!bRes.rows[0]) { const err = new Error('Target balance account missing.'); err.status = 400; throw err; }
        const avail = Number(bRes.rows[0].current_balance);
        if (amt > avail + 0.009) {
          const err = new Error(`Insufficient company balance. Available: ৳${avail.toFixed(2)}.`);
          err.status = 400;
          err.code = 'INSUFFICIENT_BALANCE';
          throw err;
        }
        await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [amt, cur.balance_id]);

        if (lockedWallet) {
          const wBefore = Number(lockedWallet.current_balance);
          const wAfter = Number((wBefore - amt).toFixed(2));
          if (source === 'investment') {
            await client.query(
              `UPDATE shareholder_wallets SET total_invested_withdrawn = total_invested_withdrawn + $1, total_withdrawn = total_withdrawn + $1, updated_at = NOW() WHERE id = $2`,
              [amt, lockedWallet.id]
            );
          } else {
            await client.query(
              `UPDATE shareholder_wallets SET total_profit_withdrawn = total_profit_withdrawn + $1, total_withdrawn = total_withdrawn + $1, updated_at = NOW() WHERE id = $2`,
              [amt, lockedWallet.id]
            );
          }
          await client.query(
            `INSERT INTO shareholder_wallet_transactions
               (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
             VALUES ($1,$2,$3,'withdrawal',$4,'debit',$5,$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
            [
              makeCode('WTXN'), lockedWallet.id, cur.shareholder_id, cur.id, amt, wBefore, wAfter,
              cur.currency || 'BDT', `Withdrawal (${source}) ${cur.withdrawal_number}`,
              JSON.stringify({ withdrawal_number: cur.withdrawal_number, wallet_source: source }),
              auth.admin.id,
            ]
          );
        }
      }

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
      return uRes.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Withdrawal not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'withdrawals', action: d.status, entityType: 'withdrawals', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: `Withdrawal marked as ${d.status}.`, data: updated });
  } catch (err) {
    if (err?.status) {
      return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    }
    console.error('[api/admin/withdrawals:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
