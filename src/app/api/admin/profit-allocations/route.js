import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createManualSchema = z.object({
  profit_id: z.string().uuid('Select a profit record.'),
  shareholder_id: z.string().uuid('Select a shareholder.'),
  ownership_percentage: z.coerce.number().min(0).max(100),
  allocated_amount: z.coerce.number().positive('Allocated amount must be greater than zero.'),
  credit_now: z.boolean().optional().default(true),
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
      clauses.push(`(COALESCE(p.profit_code, '') ILIKE $${i} OR COALESCE(o.order_number, '') ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, profitsRes, holdersRes, summaryRes] = await Promise.all([
      query(
        `SELECT pa.id, pa.profit_id, p.profit_code, o.order_number, p.net_profit, p.total_cost_of_goods, p.total_revenue,
                p.period_start, p.period_end,
                pa.shareholder_id, sh.full_name AS shareholder_name, sh.shareholder_code,
                pa.withdrawal_id, pa.ownership_percentage, pa.allocated_amount, pa.status, pa.allocated_at
         FROM profit_allocations pa
         LEFT JOIN profits p ON p.id = pa.profit_id
         LEFT JOIN orders o ON o.id = p.order_id
         LEFT JOIN shareholders sh ON sh.id = pa.shareholder_id
         ${whereSql}
         ORDER BY pa.allocated_at DESC
         LIMIT 200`,
        params
      ),
      query(
        `SELECT p.id, p.profit_code, o.order_number, p.period_type,
                p.total_cost_of_goods, p.total_revenue, p.gross_profit, p.net_profit,
                p.distributed_amount, p.retained_amount,
                GREATEST(p.net_profit - p.distributed_amount, 0)::numeric(16,2) AS remaining_amount,
                p.distribution_status
         FROM profits p
         LEFT JOIN orders o ON o.id = p.order_id
         ORDER BY p.created_at DESC
         LIMIT 200`
      ),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name,
                COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage,
                COALESCE(w.available_profit, 0)::numeric(16,2) AS available_profit,
                COALESCE(w.current_balance, 0)::numeric(16,2) AS wallet_balance
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         LEFT JOIN shareholder_wallets w ON w.shareholder_id = sh.id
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
    if (body?.mode === 'auto') {
      return NextResponse.json(
        { ok: false, error: 'Automatic profit distribution is disabled. Please allocate manually to each shareholder.' },
        { status: 400 }
      );
    }

    const parsed = createManualSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const pRes = await client.query(`SELECT id, profit_code, net_profit FROM profits WHERE id = $1 FOR UPDATE`, [d.profit_id]);
      const profit = pRes.rows[0];
      if (!profit) throw new Error('NOT_FOUND:Profit record not found.');

      const net = Number(profit.net_profit || 0);
      if (net <= 0) throw new Error('BAD_AMOUNT:This profit entry has no positive net profit to allocate.');

      const curSumRes = await client.query(
        `SELECT COALESCE(SUM(allocated_amount), 0)::numeric(16,2) AS dist FROM profit_allocations WHERE profit_id = $1`,
        [d.profit_id]
      );
      const alreadyAllocated = Number(curSumRes.rows[0]?.dist || 0);
      const remaining = Number(Math.max(net - alreadyAllocated, 0).toFixed(2));
      if (d.allocated_amount > remaining + 0.009) {
        throw new Error(`BAD_AMOUNT:Amount exceeds remaining unallocated profit (৳${remaining.toFixed(2)} remaining).`);
      }

      const targetStatus = d.credit_now ? 'credited' : 'pending';
      const ins = await client.query(
        `INSERT INTO profit_allocations (profit_id, shareholder_id, ownership_percentage, allocated_amount, status)
         VALUES ($1,$2,$3,$4,$5)
         RETURNING *`,
        [d.profit_id, d.shareholder_id, d.ownership_percentage, d.allocated_amount, targetStatus]
      );
      const allocation = ins.rows[0];

      // Credit shareholder wallet immediately when admin confirms manual allocation
      if (d.credit_now) {
        await client.query(
          `INSERT INTO shareholder_wallets (shareholder_id) VALUES ($1) ON CONFLICT (shareholder_id) DO NOTHING`,
          [d.shareholder_id]
        );
        const wRes = await client.query(
          `SELECT id, current_balance FROM shareholder_wallets WHERE shareholder_id = $1 FOR UPDATE`,
          [d.shareholder_id]
        );
        const wallet = wRes.rows[0];
        const wBefore = Number(wallet.current_balance);
        const wAfter = Number((wBefore + Number(d.allocated_amount)).toFixed(2));
        await client.query(
          `UPDATE shareholder_wallets SET total_profit_earned = total_profit_earned + $1, updated_at = NOW() WHERE id = $2`,
          [d.allocated_amount, wallet.id]
        );
        await client.query(
          `INSERT INTO shareholder_wallet_transactions
             (transaction_number, wallet_id, shareholder_id, source_type, source_id, direction, amount, balance_before, balance_after, currency, description, metadata, created_by, created_by_type)
           VALUES ($1,$2,$3,'profit_allocation',$4,'credit',$5,$6,$7,'BDT',$8,$9::jsonb,$10,'admin')`,
          [
            makeCode('WTXN'), wallet.id, d.shareholder_id, allocation.id, d.allocated_amount, wBefore, wAfter,
            `Manual profit allocation from ${profit.profit_code} (${d.ownership_percentage}%)`,
            JSON.stringify({ profit_id: d.profit_id, profit_code: profit.profit_code, ownership_percentage: d.ownership_percentage }),
            auth.admin.id,
          ]
        );
      }

      const dist = Number((alreadyAllocated + Number(d.allocated_amount)).toFixed(2));
      const newRetained = Math.max(Number((net - dist).toFixed(2)), 0);
      const dStatus = dist >= net - 0.01 ? 'distributed' : dist > 0 ? 'partially_distributed' : 'undistributed';
      await client.query(
        `UPDATE profits SET distributed_amount = $1, retained_amount = $2, distribution_status = $3, updated_at = NOW() WHERE id = $4`,
        [dist, newRetained, dStatus, d.profit_id]
      );
      return allocation;
    });

    await logAdminActivity({ account: auth.admin, module: 'profit-allocations', action: 'manual_allocate', entityType: 'profit_allocations', entityId: created.id, request });
    return NextResponse.json({
      ok: true,
      message: d.credit_now ? 'Profit allocated and credited to shareholder wallet.' : 'Pending profit allocation saved.',
      data: created,
    }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'This shareholder already has an allocation for this profit entry.' }, { status: 409 });
    const msg = String(err?.message || '');
    if (msg.startsWith('NOT_FOUND:')) return NextResponse.json({ ok: false, error: msg.slice(10) }, { status: 404 });
    if (msg.startsWith('BAD_AMOUNT:')) return NextResponse.json({ ok: false, error: msg.slice(11) }, { status: 400 });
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
          [makeCode('WTXN'), wallet.id, cur.shareholder_id, cur.id, amt, wBefore, wAfter, `Profit allocation (${d.status})`, auth.admin.id]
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
