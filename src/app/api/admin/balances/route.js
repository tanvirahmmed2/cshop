import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  code: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(150),
  account_type: z.enum(['cash', 'bank', 'mobile_banking', 'payment_gateway', 'reserve', 'equity']).default('cash'),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  account_holder_name: z.string().trim().max(150).optional().or(z.literal('')),
  account_number: z.string().trim().max(100).optional().or(z.literal('')),
  bank_name: z.string().trim().max(150).optional().or(z.literal('')),
  routing_number: z.string().trim().max(60).optional().or(z.literal('')),
  opening_balance: z.coerce.number().default(0),
  is_default: z.boolean().default(false),
  is_active: z.boolean().default(true),
  is_manager_allowed: z.boolean().default(false),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(150).optional(),
  account_type: z.enum(['cash', 'bank', 'mobile_banking', 'payment_gateway', 'reserve', 'equity']).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  account_holder_name: z.string().trim().max(150).optional().or(z.literal('')),
  account_number: z.string().trim().max(100).optional().or(z.literal('')),
  bank_name: z.string().trim().max(150).optional().or(z.literal('')),
  routing_number: z.string().trim().max(60).optional().or(z.literal('')),
  current_balance: z.coerce.number().optional(),
  is_default: z.boolean().optional(),
  is_active: z.boolean().optional(),
  is_manager_allowed: z.boolean().optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const accountType = (sp.get('account_type') || '').trim();
    const status = (sp.get('status') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(code ILIKE $${i} OR name ILIKE $${i} OR COALESCE(bank_name, '') ILIKE $${i} OR COALESCE(account_number, '') ILIKE $${i})`);
    }
    if (accountType) {
      params.push(accountType);
      clauses.push(`account_type = $${params.length}`);
    }
    if (status === 'active') clauses.push(`is_active = TRUE`);
    if (status === 'inactive') clauses.push(`is_active = FALSE`);

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rowsRes, summaryRes, branchSumRes, walletSumRes] = await Promise.all([
      query(
        `SELECT id, code, name, account_type, currency, account_holder_name, account_number,
                bank_name, routing_number, opening_balance, current_balance, is_default, is_active, is_manager_allowed,
                notes, created_at, updated_at
         FROM balances
         ${whereSql}
         ORDER BY is_default DESC, is_active DESC, name ASC`,
        params
      ),
      query(
        `SELECT COUNT(*)::int AS total_accounts,
                COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_accounts,
                COALESCE(SUM(current_balance) FILTER (WHERE is_active = TRUE), 0)::numeric(16,2) AS total_balance,
                COALESCE(SUM(opening_balance), 0)::numeric(16,2) AS total_opening
         FROM balances`
      ),
      query(
        `SELECT COALESCE(SUM(current_balance) FILTER (WHERE is_active = TRUE), 0)::numeric(16,2) AS total_branch_balance
         FROM branch_balances`
      ),
      query(
        `SELECT COALESCE(SUM(total_invested), 0)::numeric(16,2) AS total_invested,
                COALESCE(SUM(total_profit_earned), 0)::numeric(16,2) AS total_profit_earned,
                COALESCE(SUM(total_withdrawn), 0)::numeric(16,2) AS total_withdrawn,
                COALESCE(SUM(current_balance), 0)::numeric(16,2) AS total_wallet_balance
         FROM shareholder_wallets`
      ),
    ]);

    const centralTotal = Number(summaryRes.rows[0]?.total_balance || 0);
    const branchTotal = Number(branchSumRes.rows[0]?.total_branch_balance || 0);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        summary: {
          ...summaryRes.rows[0],
          total_branch_balance: branchTotal,
          combined_company_balance: Number((centralTotal + branchTotal).toFixed(2)),
          wallets: walletSumRes.rows[0],
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/balances:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      if (d.is_default) {
        await client.query(`UPDATE balances SET is_default = FALSE, updated_at = NOW() WHERE is_default = TRUE`);
      }
      const res = await client.query(
        `INSERT INTO balances
           (code, name, account_type, currency, account_holder_name, account_number, bank_name, routing_number, opening_balance, current_balance, is_default, is_active, is_manager_allowed, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          d.code.toUpperCase(),
          d.name,
          d.account_type,
          d.currency.toUpperCase(),
          d.account_holder_name || null,
          d.account_number || null,
          d.bank_name || null,
          d.routing_number || null,
          d.opening_balance,
          d.is_default,
          d.is_active,
          d.is_manager_allowed,
          d.notes || null,
        ]
      );
      return res.rows[0];
    });

    await logAdminActivity({ account: auth.admin, module: 'balances', action: 'create', entityType: 'balances', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Balance account created.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') {
      return NextResponse.json({ ok: false, error: 'An account with this code already exists.' }, { status: 409 });
    }
    console.error('[api/admin/balances:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const cur = await client.query(`SELECT id FROM balances WHERE id = $1 FOR UPDATE`, [d.id]);
      if (cur.rowCount === 0) return null;

      if (d.is_default === true) {
        await client.query(`UPDATE balances SET is_default = FALSE, updated_at = NOW() WHERE id <> $1 AND is_default = TRUE`, [d.id]);
      }

      const sets = ['updated_at = NOW()'];
      const vals = [];
      const push = (col, val) => {
        vals.push(val);
        sets.push(`${col} = $${vals.length}`);
      };

      if (d.name !== undefined) push('name', d.name);
      if (d.account_type !== undefined) push('account_type', d.account_type);
      if (d.currency !== undefined) push('currency', d.currency.toUpperCase());
      if (d.account_holder_name !== undefined) push('account_holder_name', d.account_holder_name || null);
      if (d.account_number !== undefined) push('account_number', d.account_number || null);
      if (d.bank_name !== undefined) push('bank_name', d.bank_name || null);
      if (d.routing_number !== undefined) push('routing_number', d.routing_number || null);
      if (d.current_balance !== undefined) push('current_balance', d.current_balance);
      if (d.is_default !== undefined) push('is_default', d.is_default);
      if (d.is_active !== undefined) push('is_active', d.is_active);
      if (d.is_manager_allowed !== undefined) push('is_manager_allowed', d.is_manager_allowed);
      if (d.notes !== undefined) push('notes', d.notes || null);

      vals.push(d.id);
      const res = await client.query(`UPDATE balances SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
      return res.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Account not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'balances', action: 'update', entityType: 'balances', entityId: updated.id, request });
    return NextResponse.json({ ok: true, message: 'Balance account updated.', data: updated });
  } catch (err) {
    console.error('[api/admin/balances:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
