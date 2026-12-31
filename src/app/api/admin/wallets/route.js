import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('shareholders.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const shareholderId = (sp.get('shareholder_id') || '').trim();
    const sourceType = (sp.get('source_type') || '').trim();
    const search = (sp.get('search') || '').trim();

    const wClauses = ['sh.deleted_at IS NULL'];
    const wParams = [];
    if (search) {
      wParams.push(`%${search}%`);
      const i = wParams.length;
      wClauses.push(`(sh.full_name ILIKE $${i} OR sh.shareholder_code ILIKE $${i})`);
    }
    if (shareholderId) {
      wParams.push(shareholderId);
      wClauses.push(`sh.id = $${wParams.length}`);
    }

    const txClauses = [];
    const txParams = [];
    if (shareholderId) {
      txParams.push(shareholderId);
      txClauses.push(`wt.shareholder_id = $${txParams.length}`);
    }
    if (sourceType) {
      txParams.push(sourceType);
      txClauses.push(`wt.source_type = $${txParams.length}`);
    }
    const txWhere = txClauses.length ? `WHERE ${txClauses.join(' AND ')}` : '';

    const [walletsRes, txRes, summaryRes, holdersRes] = await Promise.all([
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT w.id, w.shareholder_id, sh.shareholder_code, sh.full_name AS shareholder_name, sh.status,
                COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage,
                w.currency, w.total_invested, w.total_invested_withdrawn, w.available_investment,
                w.total_profit_earned, w.total_profit_withdrawn, w.available_profit,
                w.total_withdrawn, w.current_balance, w.updated_at
         FROM shareholder_wallets w
         INNER JOIN shareholders sh ON sh.id = w.shareholder_id
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         WHERE ${wClauses.join(' AND ')}
         ORDER BY w.current_balance DESC, sh.full_name ASC`,
        wParams
      ),
      query(
        `SELECT wt.id, wt.transaction_number, wt.wallet_id, wt.shareholder_id, sh.full_name AS shareholder_name,
                wt.source_type, wt.source_id, wt.direction, wt.amount, wt.balance_before, wt.balance_after,
                wt.currency, wt.description, wt.transacted_at
         FROM shareholder_wallet_transactions wt
         LEFT JOIN shareholders sh ON sh.id = wt.shareholder_id
         ${txWhere}
         ORDER BY wt.transacted_at DESC
         LIMIT 200`,
        txParams
      ),
      query(
        `SELECT COUNT(*)::int AS wallet_count,
                COALESCE(SUM(total_invested), 0)::numeric(16,2) AS total_invested,
                COALESCE(SUM(available_investment), 0)::numeric(16,2) AS total_available_investment,
                COALESCE(SUM(total_profit_earned), 0)::numeric(16,2) AS total_profit_earned,
                COALESCE(SUM(total_withdrawn), 0)::numeric(16,2) AS total_withdrawn,
                COALESCE(SUM(available_profit), 0)::numeric(16,2) AS total_available_profit,
                COALESCE(SUM(current_balance), 0)::numeric(16,2) AS total_wallet_balance
         FROM shareholder_wallets`
      ),
      query(`SELECT id, shareholder_code, full_name FROM shareholders WHERE deleted_at IS NULL ORDER BY full_name ASC`),
    ]);

    return NextResponse.json({
      ok: true,
      data: walletsRes.rows,
      meta: {
        transactions: txRes.rows,
        shareholders: holdersRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/wallets:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
