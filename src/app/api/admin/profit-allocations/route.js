import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createManualSchema = z.object({
  mode: z.literal('manual').default('manual'),
  profit_id: z.string().uuid(),
  shareholder_id: z.string().uuid(),
  ownership_percentage: z.coerce.number().min(0).max(100),
  allocated_amount: z.coerce.number().min(0),
});

const autoDistributeSchema = z.object({
  mode: z.literal('auto'),
  profit_id: z.string().uuid(),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['pending', 'credited', 'withdrawn', 'reinvested']),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('profits.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const status = (sp.get('status') || '').trim();
    const profitId = (sp.get('profit_id') || '').trim();
    const search = (sp.get('search') || '').trim();

    const clauses = [];
    const params = [];
    if (status) {
      params.push(status);
      clauses.push(`pa.status = $${params.length}`);
    }
    if (profitId) {
      params.push(profitId);
      clauses.push(`pa.profit_id = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(COALESCE(p.profit_code, '') ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, profitsRes, holdersRes, summaryRes] = await Promise.all([
      query(
        `SELECT pa.id, pa.profit_id, p.profit_code, p.net_profit, p.period_start, p.period_end,
                pa.shareholder_id, sh.full_name AS shareholder_name, sh.shareholder_code,
                pa.withdrawal_id, pa.ownership_percentage, pa.allocated_amount, pa.status, pa.allocated_at
         FROM profit_allocations pa
         LEFT JOIN profits p ON p.id = pa.profit_id
         LEFT JOIN shareholders sh ON sh.id = pa.shareholder_id
         ${whereSql}
         ORDER BY pa.allocated_at DESC
         LIMIT 200`,
        params
      ),
      query(`SELECT id, profit_code, period_type, net_profit, distributed_amount, retained_amount, distribution_status FROM profits ORDER BY created_at DESC LIMIT 100`),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name, COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL AND sh.status = 'active'
         ORDER BY COALESCE(p.ownership_percentage, 0) DESC, sh.full_name ASC`
      ),
      query(
        `SELECT COUNT(*)::int AS total_count,
                COALESCE(SUM(allocated_amount), 0)::numeric(16,2) AS total_allocated,
                COALESCE(SUM(allocated_amount) FILTER (WHERE status = 'pending'), 0)::numeric(16,2) AS pending_total,
                COALESCE(SUM(allocated_amount) FILTER (WHERE status = 'credited'), 0)::numeric(16,2) AS credited_total
         FROM profit_allocations`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        profits: profitsRes.rows,
        shareholders: holdersRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/profit-allocations:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('profits.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const mode = body?.mode === 'auto' ? 'auto' : 'manual';

    if (mode === 'auto') {
      const parsed = autoDistributeSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ ok: false, error: 'Valid profit_id required.' }, { status: 422 });
      const { profit_id } = parsed.data;

      const result = await withTransaction(async (client) => {
        const pRes = await client.query(`SELECT * FROM profits WHERE id = $1 FOR UPDATE`, [profit_id]);
        const profit = pRes.rows[0];
        if (!profit) throw new Error('NOT_FOUND:Profit record not found.');
        const net = Number(profit.net_profit || 0);
        if (net <= 0) throw new Error('BAD_AMOUNT:Net profit must be positive to distribute.');

        const shRes = await client.query(
          `WITH sh_pct AS (
             SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
             FROM shares GROUP BY shareholder_id
           )
           SELECT sh.id, p.ownership_percentage
           FROM shareholders sh
           INNER JOIN sh_pct p ON p.shareholder_id = sh.id
           WHERE sh.deleted_at IS NULL AND sh.status = 'active' AND p.ownership_percentage > 0
           ORDER BY p.ownership_percentage DESC, sh.id ASC`
        );
        if (shRes.rowCount === 0) throw new Error('NO_HOLDERS:No active shareholders with assigned share percentage > 0.');

        const totalPct = shRes.rows.reduce((s, r) => s + Number(r.ownership_percentage), 0);
        const targetDist = Number(((net * Math.min(totalPct, 100)) / 100).toFixed(2));
        let runningSum = 0;
        let createdCount = 0;

        for (let i = 0; i < shRes.rows.length; i += 1) {
          const sh = shRes.rows[i];
          const pct = Number(sh.ownership_percentage);
          const isLast = i === shRes.rows.length - 1;
          const rawAmt = Number(((net * pct) / 100).toFixed(2));
          const amt = isLast ? Math.max(Number((targetDist - runningSum).toFixed(2)), 0) : rawAmt;
          runningSum = Number((runningSum + amt).toFixed(2));

          const ins = await client.query(
            `INSERT INTO profit_allocations (profit_id, shareholder_id, ownership_percentage, allocated_amount, status)
             VALUES ($1,$2,$3,$4,'pending')
             ON CONFLICT (profit_id, shareholder_id) DO NOTHING
             RETURNING id`,
            [profit_id, sh.id, pct, amt]
          );
          if (ins.rowCount > 0) createdCount += 1;
        }

        const sumRes = await client.query(
          `SELECT COALESCE(SUM(allocated_amount), 0)::numeric(16,2) AS dist FROM profit_allocations WHERE profit_id = $1`,
          [profit_id]
        );
        const dist = Number(sumRes.rows[0].dist);
        const retained = Math.max(Number((net - dist).toFixed(2)), 0);
        const dStatus = dist >= net - 0.01 ? 'distributed' : dist > 0 ? 'partially_distributed' : 'undistributed';
        await client.query(
          `UPDATE profits SET distributed_amount = $1, retained_amount = $2, distribution_status = $3, updated_at = NOW() WHERE id = $4`,
          [dist, retained, dStatus, profit_id]
        );
        return { createdCount, distributed_amount: dist };
      });

      await logAdminActivity({ account: auth.admin, module: 'profit-allocations', action: 'auto_distribute', entityType: 'profits', entityId: profit_id, request });
      return NextResponse.json({
        ok: true,
        message: result.createdCount > 0 ? `Created ${result.createdCount} shareholder allocations.` : 'All active shareholders already allocated for this profit.',
        data: result,
      }, { status: 201 });
    }

    const parsed = createManualSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const pRes = await client.query(`SELECT id, net_profit FROM profits WHERE id = $1 FOR UPDATE`, [d.profit_id]);
      const profit = pRes.rows[0];
      if (!profit) throw new Error('NOT_FOUND:Profit record not found.');

      const ins = await client.query(
        `INSERT INTO profit_allocations (profit_id, shareholder_id, ownership_percentage, allocated_amount, status)
         VALUES ($1,$2,$3,$4,'pending')
         RETURNING *`,
        [d.profit_id, d.shareholder_id, d.ownership_percentage, d.allocated_amount]
      );

      const net = Number(profit.net_profit || 0);
      const sumRes = await client.query(`SELECT COALESCE(SUM(allocated_amount), 0)::numeric(16,2) AS dist FROM profit_allocations WHERE profit_id = $1`, [d.profit_id]);
      const dist = Number(sumRes.rows[0].dist);
      const retained = Math.max(Number((net - dist).toFixed(2)), 0);
      const dStatus = dist >= net - 0.01 && net > 0 ? 'distributed' : dist > 0 ? 'partially_distributed' : 'undistributed';
      await client.query(`UPDATE profits SET distributed_amount = $1, retained_amount = $2, distribution_status = $3, updated_at = NOW() WHERE id = $4`, [dist, retained, dStatus, d.profit_id]);
      return ins.rows[0];
    });

    await logAdminActivity({ account: auth.admin, module: 'profit-allocations', action: 'create', entityType: 'profit_allocations', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Profit allocation added.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'This shareholder already has an allocation for this profit entry.' }, { status: 409 });
    const msg = String(err?.message || '');
    if (msg.startsWith('NOT_FOUND:')) return NextResponse.json({ ok: false, error: msg.slice(10) }, { status: 404 });
    if (msg.startsWith('BAD_AMOUNT:') || msg.startsWith('NO_HOLDERS:')) return NextResponse.json({ ok: false, error: msg.split(':').slice(1).join(':') }, { status: 422 });
    console.error('[api/admin/profit-allocations:POST]', msg);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('profits.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM profit_allocations WHERE id = $1 FOR UPDATE`, [d.id]);
      const cur = curRes.rows[0];
      if (!cur) return null;

      const uRes = await client.query(
        `UPDATE profit_allocations SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
        [d.status, d.id]
      );

      // Idempotently credit shareholder wallet when transitioning from 'pending' into 'credited' or 'reinvested'
      if (['credited', 'reinvested'].includes(d.status) && cur.status === 'pending') {
        const amt = Number(cur.allocated_amount);
        await client.query(
          `INSERT INTO shareholder_wallets (shareholder_id) VALUES ($1) ON CONFLICT (shareholder_id) DO NOTHING`,
          [cur.shareholder_id]
        );
        const wRes = await client.query(
          `SELECT id, current_balance FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`,
          [cur.shareholder_id]
        );
        const wallet = wRes.rows[0];
        const wBefore = Number(wallet.current_balance);
        const wAfter = Number((wBefore + amt).toFixed(2));
        await client.query(
          `UPDATE shareholder_wallets SET total_profit_earned = total_profit_earned + $1, updated_at = NOW() WHERE id = $2`,
          [amt, wallet.id]
        );
        await client.query(
          `INSERT INTO shareholder_wallet_transactions
             (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, created_by, created_by_type)
           VALUES ($1,$2,$3,'profit_allocation',$4,'credit',$5,$6,$7,'BDT',$8,$9,'admin')`,
          [
            `WTXN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
            wallet.id, cur.shareholder_id, cur.id, amt, wBefore, wAfter,
            `Profit allocation (${d.status})`, auth.admin.id,
          ]
        );
      }

      return uRes.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Allocation not found.' }, { status: 404 });

    await logAdminActivity({ account: auth.admin, module: 'profit-allocations', action: d.status, entityType: 'profit_allocations', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: `Allocation marked as ${d.status}.`, data: updated });
  } catch (err) {
    console.error('[api/admin/profit-allocations:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
