import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  branch_id: z.string().uuid().nullable().optional().or(z.literal('')),
  period_type: z.enum(['order', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom']).default('monthly'),
  period_start: z.string().trim().optional().or(z.literal('')),
  period_end: z.string().trim().optional().or(z.literal('')),
  total_revenue: z.coerce.number().default(0),
  total_cost_of_goods: z.coerce.number().default(0),
  total_expenses: z.coerce.number().default(0),
  other_income: z.coerce.number().default(0),
  tax_amount: z.coerce.number().default(0),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  total_revenue: z.coerce.number().optional(),
  total_cost_of_goods: z.coerce.number().optional(),
  total_expenses: z.coerce.number().optional(),
  other_income: z.coerce.number().optional(),
  tax_amount: z.coerce.number().optional(),
  period_start: z.string().trim().nullable().optional().or(z.literal('')),
  period_end: z.string().trim().nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('profits.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('distribution_status') || '').trim();
    const periodType = (sp.get('period_type') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(p.profit_code ILIKE $${i} OR COALESCE(o.order_number, '') ILIKE $${i} OR COALESCE(b.name, '') ILIKE $${i} OR COALESCE(p.notes, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`p.distribution_status = $${params.length}`);
    }
    if (periodType) {
      params.push(periodType);
      clauses.push(`p.period_type = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, branchesRes, holdersRes, summaryRes] = await Promise.all([
      query(
        `SELECT p.id, p.profit_code, p.branch_id, b.name AS branch_name, p.order_id, o.order_number, o.channel,
                p.period_type, p.period_start, p.period_end,
                p.total_revenue, p.total_cost_of_goods, p.gross_profit,
                p.total_expenses, p.other_income, p.tax_amount, p.net_profit,
                p.currency, p.distribution_status, p.distributed_amount, p.retained_amount,
                GREATEST(p.net_profit - p.distributed_amount, 0)::numeric(16,2) AS remaining_amount,
                p.notes, p.created_at
         FROM profits p
         LEFT JOIN orders o ON o.id = p.order_id
         LEFT JOIN branches b ON b.id = p.branch_id
         ${whereSql}
         ORDER BY p.created_at DESC
         LIMIT 200`,
        params
      ),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name, p.ownership_percentage
         FROM shareholders sh
         INNER JOIN sh_pct p ON p.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL AND sh.status = 'active' AND p.ownership_percentage > 0
         ORDER BY p.ownership_percentage DESC, sh.full_name ASC`
      ),
      query(
        `SELECT COUNT(*)::int AS total_entries,
                COALESCE(SUM(total_revenue), 0)::numeric(16,2) AS total_revenue,
                COALESCE(SUM(gross_profit), 0)::numeric(16,2) AS gross_profit,
                COALESCE(SUM(net_profit), 0)::numeric(16,2) AS net_profit,
                COALESCE(SUM(distributed_amount), 0)::numeric(16,2) AS distributed_amount,
                COALESCE(SUM(retained_amount), 0)::numeric(16,2) AS retained_amount
         FROM profits`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        branches: branchesRes.rows,
        shareholders: holdersRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/profits:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('profits.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    if (body?.action === 'calculate') {
      const periodType = ['daily', 'weekly', 'monthly', 'quarterly', 'yearly', 'custom'].includes(body.period_type) ? body.period_type : 'monthly';
      const startDate = String(body.period_start || '').trim();
      const endDate = String(body.period_end || '').trim();
      const branchId = body.branch_id || null;

      let dateFilter = 'o.placed_at::date = CURRENT_DATE';
      let expDateFilter = 'e.expense_date = CURRENT_DATE';
      const params = [];
      if (startDate && endDate) {
        params.push(startDate, endDate);
        dateFilter = 'o.placed_at::date BETWEEN $1::date AND $2::date';
        expDateFilter = 'e.expense_date BETWEEN $1::date AND $2::date';
      } else if (periodType === 'weekly') {
        dateFilter = "o.placed_at::date >= CURRENT_DATE - INTERVAL '6 days'";
        expDateFilter = "e.expense_date >= CURRENT_DATE - INTERVAL '6 days'";
      } else if (periodType === 'monthly') {
        dateFilter = "date_trunc('month', o.placed_at) = date_trunc('month', CURRENT_DATE)";
        expDateFilter = "date_trunc('month', e.expense_date) = date_trunc('month', CURRENT_DATE)";
      } else if (periodType === 'yearly') {
        dateFilter = "date_trunc('year', o.placed_at) = date_trunc('year', CURRENT_DATE)";
        expDateFilter = "date_trunc('year', e.expense_date) = date_trunc('year', CURRENT_DATE)";
      }

      const branchClauseO = branchId ? `AND o.branch_id = ${params.length + 1}` : '';
      const branchClauseE = branchId ? `AND e.branch_id = ${params.length + 1}` : '';
      const qParams = branchId ? [...params, branchId] : params;

      const [salesRes, expRes] = await Promise.all([
        query(
          `SELECT COALESCE(SUM(oi.line_total), 0)::numeric(16,2) AS total_revenue,
                  COALESCE(SUM(oi.quantity * COALESCE(pv.cost_price, 0)), 0)::numeric(16,2) AS total_cost_of_goods
           FROM orders o
           INNER JOIN order_items oi ON oi.order_id = o.id
           LEFT JOIN product_variants pv ON pv.id = oi.variant_id
           LEFT JOIN order_statuses os ON os.id = o.status_id
           WHERE o.deleted_at IS NULL AND os.code = 'completed' AND ${dateFilter} ${branchClauseO}`,
          qParams
        ),
        query(
          `SELECT COALESCE(SUM(e.paid_amount), 0)::numeric(16,2) AS total_expenses
           FROM expenses e
           WHERE e.deleted_at IS NULL AND ${expDateFilter} ${branchClauseE}`,
          qParams
        ),
      ]);

      const totalRevenue = Number(salesRes.rows[0]?.total_revenue || 0);
      const totalCogs = Number(salesRes.rows[0]?.total_cost_of_goods || 0);
      const totalExpenses = Number(expRes.rows[0]?.total_expenses || 0);
      const grossProfit = Number((totalRevenue - totalCogs).toFixed(2));
      const netProfit = Number((grossProfit - totalExpenses).toFixed(2));

      return NextResponse.json({
        ok: true,
        data: { period_type: periodType, period_start: startDate || null, period_end: endDate || null, branch_id: branchId, total_revenue: totalRevenue, total_cost_of_goods: totalCogs, gross_profit: grossProfit, total_expenses: totalExpenses, net_profit: netProfit },
      });
    }
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const net = d.total_revenue - d.total_cost_of_goods - d.total_expenses + d.other_income - d.tax_amount;
    const retained = net > 0 ? net : 0;

    const res = await query(
      `INSERT INTO profits
         (profit_code, branch_id, period_type, period_start, period_end,
          total_revenue, total_cost_of_goods, total_expenses, other_income, tax_amount,
          currency, retained_amount, notes, calculated_by, calculated_by_type, approved_by, approved_by_type, approved_at)
       VALUES ($1,$2,$3,$4::date,$5::date,$6,$7,$8,$9,$10,$11,$12,$13,$14,'admin',$14,'admin',NOW())
       RETURNING *`,
      [
        makeCode('PRF'),
        d.branch_id || null,
        d.period_type,
        d.period_start || null,
        d.period_end || null,
        d.total_revenue,
        d.total_cost_of_goods,
        d.total_expenses,
        d.other_income,
        d.tax_amount,
        d.currency.toUpperCase(),
        retained,
        d.notes || null,
        auth.admin.id,
      ]
    );
    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'profits', action: 'create', entityType: 'profits', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Profit entry recorded.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23514') return NextResponse.json({ ok: false, error: 'Period end date must be on or after start date.' }, { status: 422 });
    console.error('[api/admin/profits:POST]', err.message);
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

    const sets = ['updated_at = NOW()'];
    const vals = [];
    const push = (col, val, cast = '') => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}${cast}`);
    };
    if (d.total_revenue !== undefined) push('total_revenue', d.total_revenue);
    if (d.total_cost_of_goods !== undefined) push('total_cost_of_goods', d.total_cost_of_goods);
    if (d.total_expenses !== undefined) push('total_expenses', d.total_expenses);
    if (d.other_income !== undefined) push('other_income', d.other_income);
    if (d.tax_amount !== undefined) push('tax_amount', d.tax_amount);
    if (d.period_start !== undefined) push('period_start', d.period_start || null, '::date');
    if (d.period_end !== undefined) push('period_end', d.period_end || null, '::date');
    if (d.notes !== undefined) push('notes', d.notes || null);
    vals.push(d.id);

    const res = await query(`UPDATE profits SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Profit record not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'profits', action: 'update', entityType: 'profits', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Profit entry updated.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/profits:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
