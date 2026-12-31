import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  branch_id: z.string().uuid(),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  currency: z.string().trim().min(3).max(10).default('BDT'),
  opening_balance: z.coerce.number().default(0),
  is_active: z.boolean().default(true),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  balance_id: z.string().uuid().nullable().optional().or(z.literal('')),
  current_balance: z.coerce.number().optional(),
  is_active: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(b.name ILIKE $${i} OR b.code ILIKE $${i} OR bb.currency ILIKE $${i} OR COALESCE(bal.name, '') ILIKE $${i})`);
    }
    if (status === 'active') clauses.push(`bb.is_active = TRUE`);
    if (status === 'inactive') clauses.push(`bb.is_active = FALSE`);

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [rowsRes, branchesRes, balancesRes, summaryRes] = await Promise.all([
      query(
        `SELECT bb.id, bb.branch_id, b.name AS branch_name, b.code AS branch_code,
                bb.balance_id, bal.name AS balance_name, bal.code AS balance_code,
                bb.currency, bb.opening_balance, bb.current_balance, bb.is_active,
                bb.created_at, bb.updated_at
         FROM branch_balances bb
         LEFT JOIN branches b ON b.id = bb.branch_id
         LEFT JOIN balances bal ON bal.id = bb.balance_id
         ${whereSql}
         ORDER BY bb.is_active DESC, b.name ASC`,
        params
      ),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL AND is_active = TRUE ORDER BY name ASC`),
      query(`SELECT id, code, name, currency FROM balances WHERE is_active = TRUE ORDER BY is_default DESC, name ASC`),
      query(
        `SELECT COUNT(*)::int AS total_branches,
                COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_branches,
                COALESCE(SUM(current_balance) FILTER (WHERE is_active = TRUE), 0)::numeric(16,2) AS total_balance,
                COALESCE(SUM(opening_balance), 0)::numeric(16,2) AS total_opening
         FROM branch_balances`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        branches: branchesRes.rows,
        balances: balancesRes.rows,
        summary: summaryRes.rows[0],
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/branch-balances:GET]', err.message);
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

    const res = await query(
      `INSERT INTO branch_balances (branch_id, balance_id, currency, opening_balance, current_balance, is_active)
       VALUES ($1,$2,$3,$4,$4,$5)
       RETURNING *`,
      [d.branch_id, d.balance_id || null, d.currency.toUpperCase(), d.opening_balance, d.is_active]
    );

    await logAdminActivity({ account: auth.admin, branchId: d.branch_id, module: 'branch-balances', action: 'create', entityType: 'branch_balances', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Branch balance created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') {
      return NextResponse.json({ ok: false, error: 'This branch already has a balance account for that currency.' }, { status: 409 });
    }
    console.error('[api/admin/branch-balances:POST]', err.message);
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

    const sets = ['updated_at = NOW()'];
    const vals = [];
    const push = (col, val) => {
      vals.push(val);
      sets.push(`${col} = $${vals.length}`);
    };
    if (d.balance_id !== undefined) push('balance_id', d.balance_id || null);
    if (d.current_balance !== undefined) push('current_balance', d.current_balance);
    if (d.is_active !== undefined) push('is_active', d.is_active);

    vals.push(d.id);
    const res = await query(
      `UPDATE branch_balances SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`,
      vals
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ ok: false, error: 'Branch balance not found.' }, { status: 404 });
    }
    await logAdminActivity({ account: auth.admin, branchId: res.rows[0].branch_id, module: 'branch-balances', action: 'update', entityType: 'branch_balances', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Branch balance updated.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/branch-balances:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
