import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { notifyShareholdersBySms } from '@/lib/alerts/shareholderSms';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid('Select a shareholder.'),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  amount: z.coerce.number().positive('Capital amount must be greater than zero.'),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  payment_method: z.enum(['cash', 'bank_transfer', 'bkash', 'nagad', 'rocket', 'cheque', 'other']).default('cash'),
  investment_date: z.string().trim().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('investments.manage');
    if (!auth.ok) return auth.response;

    const search = (new URL(request.url).searchParams.get('search') || '').trim();
    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(i.investment_number ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i} OR COALESCE(i.notes, '') ILIKE $${i})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, txRes, holdersRes, balancesRes, summaryRes] = await Promise.all([
      query(
        `SELECT i.id, i.investment_number, i.shareholder_id, sh.full_name AS shareholder_name, sh.shareholder_code,
                i.balance_id, bal.name AS balance_name,
                i.amount, i.currency, i.payment_method, i.investment_date, i.notes, i.created_at
         FROM investments i
         LEFT JOIN shareholders sh ON sh.id = i.shareholder_id
         LEFT JOIN balances bal ON bal.id = i.balance_id
         ${whereSql}
         ORDER BY i.investment_date DESC, i.created_at DESC
         LIMIT 200`,
        params
      ),
      query(
        `SELECT it.id, it.transaction_number, it.investment_id, i.investment_number,
                it.shareholder_id, sh.full_name AS shareholder_name,
                it.balance_id, bal.name AS balance_name,
                it.amount, it.balance_before, it.balance_after, it.currency, it.notes, it.transacted_at
         FROM investment_transactions it
         LEFT JOIN investments i ON i.id = it.investment_id
         LEFT JOIN shareholders sh ON sh.id = it.shareholder_id
         LEFT JOIN balances bal ON bal.id = it.balance_id
         ORDER BY it.transacted_at DESC
         LIMIT 100`
      ),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name,
                COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage,
                COALESCE(w.total_invested, 0)::numeric(16,2) AS total_invested,
                COALESCE(w.current_balance, 0)::numeric(16,2) AS wallet_balance
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         LEFT JOIN shareholder_wallets w ON w.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL AND sh.status = 'active'
         ORDER BY sh.full_name ASC`
      ),
      query(`SELECT id, code, name, currency, current_balance, is_default FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
      query(
        `SELECT COUNT(*)::int AS total_count,
                COALESCE(SUM(amount), 0)::numeric(16,2) AS total_capital,
                COALESCE(SUM(amount) FILTER (WHERE date_trunc('month', investment_date) = date_trunc('month', CURRENT_DATE)), 0)::numeric(16,2) AS this_month_capital
         FROM investments`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        transactions: txRes.rows,
        shareholders: holdersRes.rows,
        balances: balancesRes.rows,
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
      const shRes = await client.query(`SELECT id, full_name FROM shareholders WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [d.shareholder_id]);
      if (!shRes.rows[0]) {
        const err = new Error('Shareholder not found.');
        err.status = 404;
        throw err;
      }

      // 1. Lock and credit central business balance
      const bRes = d.balance_id
        ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [d.balance_id])
        : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
      if (!bRes.rows[0]) {
        const err = new Error('No active central balance account found.');
        err.status = 404;
        throw err;
      }
      const balanceId = bRes.rows[0].id;
      const before = Number(bRes.rows[0].current_balance);
      const after = Number((before + d.amount).toFixed(2));
      await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, balanceId]);

      // 2. Insert investment record (strictly linked to shareholder_id + balance_id)
      const invRes = await client.query(
        `INSERT INTO investments
           (investment_number, shareholder_id, balance_id, amount, currency, payment_method, investment_date, notes, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),$8,$9,'admin')
         RETURNING *`,
        [
          makeCode('INV'),
          d.shareholder_id,
          balanceId,
          d.amount,
          d.currency.toUpperCase(),
          d.payment_method,
          d.investment_date || null,
          d.notes || null,
          auth.admin.id,
        ]
      );
      const inv = invRes.rows[0];

      // 3. Record investment_transactions ledger
      await client.query(
        `INSERT INTO investment_transactions
           (transaction_number, investment_id, shareholder_id, balance_id, amount, balance_before, balance_after, currency, notes, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'admin')`,
        [
          makeCode('ITXN'), inv.id, d.shareholder_id, balanceId, d.amount, before, after,
          d.currency.toUpperCase(), d.notes || `Capital added by ${shRes.rows[0].full_name}`, auth.admin.id,
        ]
      );

      // 4. Credit shareholder wallet + record wallet transaction
      await client.query(
        `INSERT INTO shareholder_wallets (shareholder_id, currency) VALUES ($1, $2) ON CONFLICT (shareholder_id) DO NOTHING`,
        [d.shareholder_id, d.currency.toUpperCase()]
      );
      const wRes = await client.query(
        `SELECT id, current_balance FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`,
        [d.shareholder_id]
      );
      const wallet = wRes.rows[0];
      const wBefore = Number(wallet.current_balance);
      const wAfter = Number((wBefore + d.amount).toFixed(2));
      await client.query(
        `UPDATE shareholder_wallets SET total_invested = total_invested + $1, updated_at = NOW() WHERE id = $2`,
        [d.amount, wallet.id]
      );
      await client.query(
        `INSERT INTO shareholder_wallet_transactions
           (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
         VALUES ($1,$2,$3,'investment',$4,'credit',$5,$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
        [
          makeCode('WTXN'), wallet.id, d.shareholder_id, inv.id, d.amount, wBefore, wAfter,
          d.currency.toUpperCase(), `Capital investment ${inv.investment_number}`,
          JSON.stringify({ investment_number: inv.investment_number, balance_id: balanceId }),
          auth.admin.id,
        ]
      );

      return { ...inv, balance_before: before, balance_after: after, wallet_balance_after: wAfter };
    });

    await logAdminActivity({ account: auth.admin, module: 'investments', action: 'add_capital', entityType: 'investments', entityId: created.id, request });
    await notifyShareholdersBySms({
      eventType: 'investment_added',
      message: `New investment added (${created.investment_number}): BDT ${Number(created.amount).toFixed(2)}. Central balance updated to BDT ${Number(created.balance_after).toFixed(2)}.`,
    });
    return NextResponse.json({ ok: true, message: 'Capital added to business balance and shareholder wallet.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, error: err.message }, { status: err.status });
    console.error('[api/admin/investments:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('investments.manage');
    if (!auth.ok) return auth.response;

    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });

    await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM investments WHERE id = $1 FOR UPDATE`, [id]);
      const cur = curRes.rows[0];
      if (!cur) {
        const err = new Error('Investment not found.');
        err.status = 404;
        throw err;
      }

      const amt = Number(cur.amount);
      const bRes = await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [cur.balance_id]);
      const avail = Number(bRes.rows[0]?.current_balance || 0);
      if (amt > avail) {
        const err = new Error(`Cannot reverse capital: insufficient central balance (৳${avail.toFixed(2)} available).`);
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const wRes = await client.query(
        `SELECT id, total_invested, current_balance FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`,
        [cur.shareholder_id]
      );
      const wallet = wRes.rows[0];
      if (wallet && amt > Number(wallet.total_invested || 0)) {
        const err = new Error('Cannot reverse capital: shareholder wallet total invested is lower than this amount.');
        err.status = 400;
        err.code = 'INSUFFICIENT_WALLET_CAPITAL';
        throw err;
      }

      await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [amt, cur.balance_id]);

      if (wallet) {
        const wBefore = Number(wallet.current_balance);
        const wAfter = Number((wBefore - amt).toFixed(2));
        await client.query(
          `UPDATE shareholder_wallets SET total_invested = total_invested - $1, updated_at = NOW() WHERE id = $2`,
          [amt, wallet.id]
        );
        await client.query(
          `INSERT INTO shareholder_wallet_transactions
             (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
           VALUES ($1,$2,$3,'investment_reversal',$4,'debit',$5,$6,$7,$8,$9,$10::jsonb,$11,'admin')`,
          [
            makeCode('WTXN'), wallet.id, cur.shareholder_id, cur.id, amt, wBefore, wAfter,
            cur.currency || 'BDT', `Reversed investment ${cur.investment_number}`,
            JSON.stringify({ investment_number: cur.investment_number }), auth.admin.id,
          ]
        );
      }

      await client.query(`DELETE FROM investment_transactions WHERE investment_id = $1`, [id]);
      await client.query(`DELETE FROM investments WHERE id = $1`, [id]);
    });

    await logAdminActivity({ account: auth.admin, module: 'investments', action: 'reverse_capital', entityType: 'investments', entityId: id, request });
    await notifyShareholdersBySms({
      eventType: 'investment_cancelled',
      message: `An investment entry (ID: ${id.slice(0, 8)}) was reversed/cancelled by admin.`,
    });
    return NextResponse.json({ ok: true, message: 'Capital entry reversed from balance and shareholder wallet.', data: { deleted: true } });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/admin/investments:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
