import { NextResponse } from 'next/server';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

export async function GET() {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const [balances, branchBalances, shareholders, shares, investments, withdrawals, profits, allocations] = await Promise.all([
      query(`SELECT id, code, name, account_type, currency, account_holder_name, account_number, bank_name, routing_number, opening_balance, current_balance, is_default, is_active, notes, updated_at FROM balances ORDER BY is_default DESC, name ASC`),
      query(`SELECT bb.id, bb.branch_id, b.name AS branch_name, bb.balance_id, bal.name AS balance_name, bb.currency, bb.opening_balance, bb.current_balance, bb.is_active, bb.updated_at
             FROM branch_balances bb
             LEFT JOIN branches b ON b.id = bb.branch_id
             LEFT JOIN balances bal ON bal.id = bb.balance_id
             ORDER BY b.name ASC`),
      query(`SELECT id, shareholder_code, full_name, phone, email, total_shares, ownership_percentage, total_invested, total_withdrawn, total_profit_earned, current_equity_balance, joined_date, status FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      query(`SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name, s.branch_id, b.name AS branch_name, s.share_class, s.transaction_type, s.quantity, s.unit_price, s.total_value, s.ownership_percentage, s.certificate_number, s.status, s.issued_date
             FROM shares s
             LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
             LEFT JOIN branches b ON b.id = s.branch_id
             ORDER BY s.created_at DESC LIMIT 100`),
      query(`SELECT i.id, i.investment_number, i.shareholder_id, sh.full_name AS shareholder_name, i.share_id, i.branch_id, b.name AS branch_name, i.balance_id, i.branch_balance_id, i.investment_type, i.title, i.amount, i.currency, i.payment_method, i.investment_date, i.status
             FROM investments i
             LEFT JOIN shareholders sh ON sh.id = i.shareholder_id
             LEFT JOIN branches b ON b.id = i.branch_id
             ORDER BY i.created_at DESC LIMIT 100`),
      query(`SELECT w.id, w.withdrawal_number, w.shareholder_id, sh.full_name AS shareholder_name, w.branch_id, b.name AS branch_name, w.balance_id, w.branch_balance_id, w.withdrawal_type, w.amount, w.currency, w.payment_method, w.status, w.requested_at
             FROM withdrawals w
             LEFT JOIN shareholders sh ON sh.id = w.shareholder_id
             LEFT JOIN branches b ON b.id = w.branch_id
             ORDER BY w.requested_at DESC LIMIT 100`),
      query(`SELECT id, profit_code, branch_id, order_id, period_type, period_start, period_end, total_revenue, total_cost_of_goods, gross_profit, total_expenses, other_income, tax_amount, net_profit, distribution_status, distributed_amount, retained_amount, created_at FROM profits ORDER BY created_at DESC LIMIT 100`),
      query(`SELECT pa.id, pa.profit_id, p.profit_code, pa.shareholder_id, sh.full_name AS shareholder_name, pa.withdrawal_id, pa.ownership_percentage, pa.allocated_amount, pa.status, pa.allocated_at
             FROM profit_allocations pa
             LEFT JOIN profits p ON p.id = pa.profit_id
             LEFT JOIN shareholders sh ON sh.id = pa.shareholder_id
             ORDER BY pa.allocated_at DESC LIMIT 100`),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        balances: balances.rows,
        branch_balances: branchBalances.rows,
        shareholders: shareholders.rows,
        shares: shares.rows,
        investments: investments.rows,
        withdrawals: withdrawals.rows,
        profits: profits.rows,
        profit_allocations: allocations.rows,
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
    const action = String(body?.action || '').toLowerCase();

    if (action === 'balance') {
      if (!body.code || !body.name) return NextResponse.json({ ok: false, error: 'Code and name are required.' }, { status: 422 });
      const opening = Number(body.opening_balance || 0);
      const res = await query(
        `INSERT INTO balances (code, name, account_type, currency, account_holder_name, account_number, bank_name, routing_number, opening_balance, current_balance, is_default, is_active, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,$10,$11,$12)
         RETURNING *`,
        [
          String(body.code).trim().toUpperCase(),
          String(body.name).trim(),
          body.account_type || 'cash',
          body.currency || 'BDT',
          body.account_holder_name || null,
          body.account_number || null,
          body.bank_name || null,
          body.routing_number || null,
          opening,
          Boolean(body.is_default),
          body.is_active !== false,
          body.notes || null,
        ]
      );
      await logAdminActivity({ account: auth.admin, module: 'equity', action: 'create_balance', entityType: 'balances', entityId: res.rows[0].id, request });
      return NextResponse.json({ ok: true, message: 'Balance account created.', data: res.rows[0] }, { status: 201 });
    }

    if (action === 'branch_balance') {
      if (!body.branch_id) return NextResponse.json({ ok: false, error: 'Branch is required.' }, { status: 422 });
      const opening = Number(body.opening_balance || 0);
      const res = await query(
        `INSERT INTO branch_balances (branch_id, balance_id, currency, opening_balance, current_balance, is_active)
         VALUES ($1,$2,$3,$4,$4,$5)
         ON CONFLICT (branch_id, currency) DO UPDATE SET
           balance_id = COALESCE(EXCLUDED.balance_id, branch_balances.balance_id),
           is_active = EXCLUDED.is_active,
           updated_at = NOW()
         RETURNING *`,
        [body.branch_id, body.balance_id || null, body.currency || 'BDT', opening, body.is_active !== false]
      );
      await logAdminActivity({ account: auth.admin, branchId: body.branch_id, module: 'equity', action: 'upsert_branch_balance', entityType: 'branch_balances', entityId: res.rows[0].id, request });
      return NextResponse.json({ ok: true, message: 'Branch balance saved.', data: res.rows[0] }, { status: 201 });
    }

    if (action === 'investment') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid investment amount required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        // Target strictly ONE balance account (branch_balance_id OR balance_id)
        let balanceId = null;
        let branchBalanceId = null;
        if (body.branch_balance_id) {
          const bbRes = await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 FOR UPDATE`, [body.branch_balance_id]);
          if (bbRes.rows[0]) {
            branchBalanceId = bbRes.rows[0].id;
            await client.query(`UPDATE branch_balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [amount, branchBalanceId]);
          }
        } else {
          const balRes = body.balance_id
            ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [body.balance_id])
            : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
          if (balRes.rows[0]) {
            balanceId = balRes.rows[0].id;
            await client.query(`UPDATE balances SET current_balance = current_balance + $1, updated_at = NOW() WHERE id = $2`, [amount, balanceId]);
          }
        }

        const invRes = await client.query(
          `INSERT INTO investments
             (investment_number, shareholder_id, share_id, branch_id, balance_id, branch_balance_id, investment_type, title, amount, payment_method, status, notes, created_by, created_by_type, approved_by, approved_by_type, approved_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'received',$11,$12,'admin',$12,'admin',NOW())
           RETURNING *`,
          [
            makeCode('INV'), body.shareholder_id || null, body.share_id || null, body.branch_id || null,
            balanceId, branchBalanceId, body.investment_type || 'capital_injection',
            body.title || 'Capital Investment', amount, body.payment_method || 'bank_transfer',
            body.notes || null, auth.admin.id,
          ]
        );
        if (body.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_invested = total_invested + $1, current_equity_balance = current_equity_balance + $1, updated_at = NOW() WHERE id = $2`,
            [amount, body.shareholder_id]
          );
        }
        return invRes.rows[0];
      });
      await logAdminActivity({ account: auth.admin, branchId: body.branch_id || null, module: 'equity', action: 'investment', entityType: 'investments', entityId: row.id, request });
      return NextResponse.json({ ok: true, message: 'Investment recorded and balance updated.', data: row }, { status: 201 });
    }

    if (action === 'withdrawal') {
      const amount = Number(body.amount);
      if (!Number.isFinite(amount) || amount <= 0) return NextResponse.json({ ok: false, error: 'Valid withdrawal amount required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        let balanceId = null;
        let branchBalanceId = null;
        if (body.branch_balance_id) {
          const bbRes = await client.query(`SELECT id, current_balance FROM branch_balances WHERE id = $1 FOR UPDATE`, [body.branch_balance_id]);
          if (bbRes.rows[0]) {
            branchBalanceId = bbRes.rows[0].id;
            await client.query(`UPDATE branch_balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [amount, branchBalanceId]);
          }
        } else {
          const balRes = body.balance_id
            ? await client.query(`SELECT id, current_balance FROM balances WHERE id = $1 FOR UPDATE`, [body.balance_id])
            : await client.query(`SELECT id, current_balance FROM balances WHERE is_active = TRUE ORDER BY is_default DESC LIMIT 1 FOR UPDATE`);
          if (balRes.rows[0]) {
            balanceId = balRes.rows[0].id;
            await client.query(`UPDATE balances SET current_balance = current_balance - $1, updated_at = NOW() WHERE id = $2`, [amount, balanceId]);
          }
        }

        const wRes = await client.query(
          `INSERT INTO withdrawals
             (withdrawal_number, branch_id, shareholder_id, balance_id, branch_balance_id, withdrawal_type, amount, payment_method, status, reason, approved_by, approved_by_type, approved_at, completed_at, requested_by, requested_by_type)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9,$10,'admin',NOW(),NOW(),$10,'admin')
           RETURNING *`,
          [
            makeCode('WDR'), body.branch_id || null, body.shareholder_id || null,
            balanceId, branchBalanceId, body.withdrawal_type || 'profit_share',
            amount, body.payment_method || 'bank_transfer', body.reason || null, auth.admin.id,
          ]
        );
        if (body.shareholder_id) {
          await client.query(
            `UPDATE shareholders SET total_withdrawn = total_withdrawn + $1, current_equity_balance = current_equity_balance - $1, updated_at = NOW() WHERE id = $2`,
            [amount, body.shareholder_id]
          );
        }
        return wRes.rows[0];
      });
      await logAdminActivity({ account: auth.admin, branchId: body.branch_id || null, module: 'equity', action: 'withdrawal', entityType: 'withdrawals', entityId: row.id, request });
      return NextResponse.json({ ok: true, message: 'Withdrawal recorded and balance updated.', data: row }, { status: 201 });
    }

    if (action === 'profit') {
      const res = await query(
        `INSERT INTO profits (profit_code, branch_id, period_type, period_start, period_end, total_revenue, total_cost_of_goods, total_expenses, other_income, tax_amount, notes, calculated_by, calculated_by_type)
         VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,$8,$9,$10,$11,$12,'admin')
         RETURNING *`,
        [
          makeCode('PRF'),
          body.branch_id || null,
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
      await logAdminActivity({ account: auth.admin, branchId: body.branch_id || null, module: 'equity', action: 'profit', entityType: 'profits', entityId: res.rows[0].id, request });
      return NextResponse.json({ ok: true, message: 'Profit entry recorded.', data: res.rows[0] }, { status: 201 });
    }

    if (action === 'share') {
      const quantity = Number(body.quantity);
      const unitPrice = Number(body.unit_price);
      if (!body.shareholder_id || quantity <= 0) return NextResponse.json({ ok: false, error: 'Shareholder and positive quantity required.' }, { status: 422 });
      const row = await withTransaction(async (client) => {
        const sRes = await client.query(
          `INSERT INTO shares (share_code, shareholder_id, branch_id, share_class, transaction_type, quantity, unit_price, ownership_percentage, status, notes, approved_by, approved_by_type, approved_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9,$10,'admin',NOW())
           RETURNING *`,
          [makeCode('SHR'), body.shareholder_id, body.branch_id || null, body.share_class || 'common', body.transaction_type || 'issuance', quantity, unitPrice, Number(body.ownership_percentage || 0), body.notes || null, auth.admin.id]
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
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate code or record already exists.' }, { status: 409 });
    console.error('[api/admin/equity:POST]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
