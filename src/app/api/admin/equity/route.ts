import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const snapshotSchema = z.object({
  balance_id: z.string().uuid().optional(),
  notes: z.string().max(1000).optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const [balances, snapshots, shareholders, shares, investments, withdrawals, profits, losses] = await Promise.all([
      query(`SELECT id, code, name, account_type, branch_id, currency, opening_balance, current_balance, is_default, is_active, updated_at FROM balances ORDER BY is_default DESC, name ASC`),
      query(`SELECT id, balance_id, snapshot_code, snapshot_type, account_name, account_type, currency, balance_amount, total_equity, total_invested, total_withdrawn, total_profit, total_loss, notes, captured_at FROM balance_snapshots ORDER BY captured_at DESC LIMIT 50`),
      query(`SELECT id, shareholder_code, full_name, phone, email, total_shares, ownership_percentage, total_invested, total_withdrawn, total_profit_earned, total_loss_allocated, current_equity_balance, status FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name, s.share_class, s.transaction_type, s.quantity, s.unit_price, s.total_value, s.ownership_percentage, s.status, s.issued_date FROM shares s LEFT JOIN shareholders sh ON sh.id = s.shareholder_id ORDER BY s.created_at DESC LIMIT 100`),
      query(`SELECT i.id, i.investment_number, i.shareholder_id, sh.full_name AS shareholder_name, i.investment_type, i.title, i.amount, i.currency, i.payment_method, i.investment_date, i.status FROM investments i LEFT JOIN shareholders sh ON sh.id = i.shareholder_id ORDER BY i.created_at DESC LIMIT 100`),
      query(`SELECT w.id, w.withdrawal_number, w.shareholder_id, sh.full_name AS shareholder_name, w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status, w.requested_at FROM withdrawals w LEFT JOIN shareholders sh ON sh.id = w.shareholder_id ORDER BY w.requested_at DESC LIMIT 100`),
      query(`SELECT id, profit_code, period_type, period_start, period_end, total_revenue, total_cost_of_goods, gross_profit, total_expenses, other_income, tax_amount, net_profit, distribution_status, created_at FROM profits ORDER BY created_at DESC LIMIT 100`),
      query(`SELECT id, loss_code, loss_category, title, amount, recovered_amount, loss_date, status, created_at FROM losses ORDER BY created_at DESC LIMIT 100`),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        balances: balances.rows,
        snapshots: snapshots.rows,
        shareholders: shareholders.rows,
        shares: shares.rows,
        investments: investments.rows,
        withdrawals: withdrawals.rows,
        profits: profits.rows,
        losses: losses.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/equity:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => ({}));
    const action = String(body?.action || 'snapshot').toLowerCase();

    if (action === 'snapshot') {
      const parsed = snapshotSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
      const snap = await withTransaction(async (client) => {
        const balRes = parsed.data.balance_id
          ? await client.query(`SELECT id, name, account_type, currency, current_balance FROM balances WHERE id = $1 LIMIT 1`, [parsed.data.balance_id])
          : await client.query(`SELECT id, name, account_type, currency, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1`);
        const bal = balRes.rows[0];
        if (!bal) throw new Error('No active balance account found.');

        const totals = await client.query(`
          SELECT
            (SELECT COALESCE(SUM(current_equity_balance),0) FROM shareholders WHERE deleted_at IS NULL) AS equity,
            (SELECT COALESCE(SUM(amount),0) FROM investments WHERE status IN ('approved','received')) AS invested,
            (SELECT COALESCE(SUM(amount),0) FROM withdrawals WHERE status IN ('approved','completed')) AS withdrawn,
            (SELECT COALESCE(SUM(net_profit),0) FROM profits) AS profit,
            (SELECT COALESCE(SUM(amount - recovered_amount),0) FROM losses WHERE status <> 'cancelled') AS loss
        `);
        const t = totals.rows[0];
        const res = await client.query(
          `INSERT INTO balance_snapshots
             (balance_id, snapshot_code, snapshot_type, account_name, account_type, currency, balance_amount,
              total_equity, total_invested, total_withdrawn, total_profit, total_loss, notes, captured_by, captured_by_type)
           VALUES ($1,$2,'manual',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'admin')
           RETURNING *`,
          [bal.id, makeCode('SNAP'), bal.name, bal.account_type, bal.currency, bal.current_balance, t.equity, t.invested, t.withdrawn, t.profit, t.loss, parsed.data.notes || null, auth.admin.id]
        );
        return res.rows[0];
      });
      await logAdminActivity({ account: auth.admin, module: 'equity', action: 'snapshot', entityType: 'balance_snapshots', entityId: snap.id, request });
      return NextResponse.json({ ok: true, message: 'Balance snapshot captured.', data: snap }, { status: 201 });
    }

    if (action === 'investment') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid investment amount required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        const balRes = await client.query(`SELECT id, name, account_type, currency, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
        const bal = balRes.rows[0] || null;
        const invRes = await client.query(
          `INSERT INTO investments (investment_number, shareholder_id, balance_id, investment_type, title, amount, payment_method, status, notes, created_by, created_by_type, approved_by, approved_by_type, approved_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'received',$8,$9,'admin',$9,'admin',NOW())
           RETURNING *`,
          [makeCode('INV'), body.shareholder_id || null, bal?.id || null, body.investment_type || 'capital_injection', body.title || 'Capital Investment', amount, body.payment_method || 'bank_transfer', body.notes || null, auth.admin.id]
        );
        if (body.shareholder_id) {
          await client.query(`UPDATE shareholders SET total_invested = total_invested + $1, current_equity_balance = current_equity_balance + $1, updated_at = NOW() WHERE id = $2`, [amount, body.shareholder_id]);
        }
        if (bal) {
          const after = Number(bal.current_balance) + amount;
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
          await client.query(
            `INSERT INTO balance_snapshots (balance_id, snapshot_code, snapshot_type, account_name, account_type, currency, balance_amount, reference_type, reference_id, captured_by, captured_by_type)
             VALUES ($1,$2,'investment',$3,$4,$5,$6,'investments',$7,$8,'admin')`,
            [bal.id, makeCode('SNAP'), bal.name, bal.account_type, bal.currency, after, invRes.rows[0].id, auth.admin.id]
          );
        }
        return invRes.rows[0];
      });
      return NextResponse.json({ ok: true, message: 'Investment recorded and balance updated.', data: row }, { status: 201 });
    }

    if (action === 'withdrawal') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid withdrawal amount required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        const balRes = await client.query(`SELECT id, name, account_type, currency, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
        const bal = balRes.rows[0] || null;
        const wRes = await client.query(
          `INSERT INTO withdrawals (withdrawal_number, shareholder_id, balance_id, withdrawal_type, amount, payment_method, status, reason, approved_by, approved_by_type, approved_at, completed_at, requested_by, requested_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,'completed',$7,$8,'admin',NOW(),NOW(),$8,'admin')
           RETURNING *`,
          [makeCode('WDR'), body.shareholder_id || null, bal?.id || null, body.withdrawal_type || 'profit_share', amount, body.payment_method || 'bank_transfer', body.reason || null, auth.admin.id]
        );
        if (body.shareholder_id) {
          await client.query(`UPDATE shareholders SET total_withdrawn = total_withdrawn + $1, current_equity_balance = current_equity_balance - $1, updated_at = NOW() WHERE id = $2`, [amount, body.shareholder_id]);
        }
        if (bal) {
          const after = Number(bal.current_balance) - amount;
          await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [after, bal.id]);
          await client.query(
            `INSERT INTO balance_snapshots (balance_id, snapshot_code, snapshot_type, account_name, account_type, currency, balance_amount, reference_type, reference_id, captured_by, captured_by_type)
             VALUES ($1,$2,'withdrawal',$3,$4,$5,$6,'withdrawals',$7,$8,'admin')`,
            [bal.id, makeCode('SNAP'), bal.name, bal.account_type, bal.currency, after, wRes.rows[0].id, auth.admin.id]
          );
        }
        return wRes.rows[0];
      });
      return NextResponse.json({ ok: true, message: 'Withdrawal recorded and balance updated.', data: row }, { status: 201 });
    }

    if (action === 'profit') {
      const res = await query(
        `INSERT INTO profits (profit_code, period_type, period_start, period_end, total_revenue, total_cost_of_goods, total_expenses, other_income, tax_amount, notes, calculated_by, calculated_by_type)
         VALUES ($1,$2,$3::date,$4::date,$5,$6,$7,$8,$9,$10,$11,'admin')
         RETURNING *`,
        [
          makeCode('PRF'),
          body.period_type || 'monthly',
          body.period_start || null,
          body.period_end || null,
          Number(body.total_revenue || 0),
          Number(body.total_cost_of_goods || 0),
          Number(body.total_expenses || 0),
          Number(body.other_income || 0),
          Number(body.tax_amount || 0),
          body.notes || null,
          auth.admin.id,
        ]
      );
      return NextResponse.json({ ok: true, message: 'Profit entry recorded.', data: res.rows[0] }, { status: 201 });
    }

    if (action === 'loss') {
      const res = await query(
        `INSERT INTO losses (loss_code, loss_category, title, description, amount, recovered_amount, loss_date, status, reported_by, reported_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),'recorded',$8,'admin')
         RETURNING *`,
        [
          makeCode('LSS'),
          body.loss_category || 'operational',
          body.title || 'Operational Loss',
          body.description || null,
          Number(body.amount || 0),
          Number(body.recovered_amount || 0),
          body.loss_date || null,
          auth.admin.id,
        ]
      );
      return NextResponse.json({ ok: true, message: 'Loss entry recorded.', data: res.rows[0] }, { status: 201 });
    }

    if (action === 'share') {
      const quantity = Number(body.quantity);
      const unitPrice = Number(body.unit_price);
      if (!body.shareholder_id || quantity <= 0) return NextResponse.json({ ok: false, error: 'Shareholder and positive quantity required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        const sRes = await client.query(
          `INSERT INTO shares (share_code, shareholder_id, share_class, transaction_type, quantity, unit_price, ownership_percentage, status, notes, approved_by, approved_by_type, approved_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'active',$8,$9,'admin',NOW())
           RETURNING *`,
          [makeCode('SHR'), body.shareholder_id, body.share_class || 'common', body.transaction_type || 'issuance', quantity, unitPrice, Number(body.ownership_percentage || 0), body.notes || null, auth.admin.id]
        );
        await client.query(
          `UPDATE shareholders SET total_shares = total_shares + $1, ownership_percentage = GREATEST(ownership_percentage, $2), updated_at = NOW() WHERE id = $3`,
          [quantity, Number(body.ownership_percentage || 0), body.shareholder_id]
        );
        return sRes.rows[0];
      });
      return NextResponse.json({ ok: true, message: 'Share issued.', data: row }, { status: 201 });
    }

    if (action === 'shareholder') {
      if (!body.full_name) return NextResponse.json({ ok: false, error: 'Full name required.' }, { status: 422 });
      const res = await query(
        `INSERT INTO shareholders (shareholder_code, full_name, email, phone, national_id, address, ownership_percentage, notes, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'admin')
         RETURNING *`,
        [makeCode('SHH'), body.full_name, body.email || null, body.phone || null, body.national_id || null, body.address || null, Number(body.ownership_percentage || 0), body.notes || null, auth.admin.id]
      );
      return NextResponse.json({ ok: true, message: 'Shareholder added.', data: res.rows[0] }, { status: 201 });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    console.error('[api/admin/equity:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
