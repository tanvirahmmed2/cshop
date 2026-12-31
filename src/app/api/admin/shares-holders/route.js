import { NextResponse } from 'next/server';
import { normalizePhone } from '@/lib/phone';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email('Valid email address is required.'),
  phone: z.string().trim().min(6, 'Phone number is required.').max(30),
  national_id: z.string().trim().max(50).optional().or(z.literal('')),
  address: z.string().trim().max(1000).optional().or(z.literal('')),
  joined_date: z.string().trim().optional().or(z.literal('')),
  status: z.enum(['active', 'inactive', 'exited']).default('active'),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = createSchema.partial().extend({
  id: z.string().uuid(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('shareholders.manage');
    if (!auth.ok) return auth.response;

    const sp = new URL(request.url).searchParams;
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();

    const clauses = ['sh.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(sh.shareholder_code ILIKE $${i} OR sh.full_name ILIKE $${i} OR COALESCE(sh.email, '') ILIKE $${i} OR COALESCE(sh.phone, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`sh.status = $${params.length}`);
    }

    const whereSql = `WHERE ${clauses.join(' AND ')}`;
    const [rowsRes, summaryRes] = await Promise.all([
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name, sh.email, sh.phone, sh.national_id, sh.address,
                sh.bank_details, sh.joined_date, sh.status, sh.notes, sh.created_at, sh.updated_at,
                COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage,
                COALESCE(w.total_invested, 0)::numeric(16,2) AS total_invested,
                COALESCE(w.total_profit_earned, 0)::numeric(16,2) AS total_profit_earned,
                COALESCE(w.total_withdrawn, 0)::numeric(16,2) AS total_withdrawn,
                GREATEST(COALESCE(w.available_profit, 0), 0)::numeric(16,2) AS available_profit,
                COALESCE(w.current_balance, 0)::numeric(16,2) AS current_equity_balance
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         LEFT JOIN shareholder_wallets w ON w.shareholder_id = sh.id
         ${whereSql}
         ORDER BY COALESCE(p.ownership_percentage, 0) DESC, sh.full_name ASC`,
        params
      ),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT COUNT(*)::int AS total_shareholders,
                COUNT(*) FILTER (WHERE sh.status = 'active')::int AS active_shareholders,
                COALESCE(SUM(COALESCE(p.ownership_percentage, 0)) FILTER (WHERE sh.status = 'active'), 0)::numeric(7,4) AS total_ownership,
                GREATEST(100 - COALESCE(SUM(COALESCE(p.ownership_percentage, 0)) FILTER (WHERE sh.status = 'active'), 0), 0)::numeric(7,4) AS remaining_ownership,
                COALESCE(SUM(COALESCE(w.total_invested, 0)), 0)::numeric(16,2) AS total_invested,
                COALESCE(SUM(COALESCE(w.total_profit_earned, 0)), 0)::numeric(16,2) AS total_profit_earned,
                COALESCE(SUM(COALESCE(w.total_withdrawn, 0)), 0)::numeric(16,2) AS total_withdrawn,
                COALESCE(SUM(COALESCE(w.current_balance, 0)), 0)::numeric(16,2) AS total_equity
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         LEFT JOIN shareholder_wallets w ON w.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL`
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { summary: summaryRes.rows[0] },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/shares-holders:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('shareholders.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO shareholders
           (shareholder_code, full_name, email, phone, national_id, address, joined_date, status, notes, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7::date, CURRENT_DATE),$8,$9,$10,'admin')
         RETURNING *`,
        [
          makeCode('SH'),
          d.full_name,
          d.email || null,
          normalizePhone(d.phone),
          d.national_id || null,
          d.address || null,
          d.joined_date || null,
          d.status,
          d.notes || null,
          auth.admin.id,
        ]
      );
      const holder = res.rows[0];
      // Automatically create wallet for every new shareholder
      await client.query(
        `INSERT INTO shareholder_wallets (shareholder_id) VALUES ($1) ON CONFLICT (shareholder_id) DO NOTHING`,
        [holder.id]
      );
      return holder;
    });

    await logAdminActivity({ account: auth.admin, module: 'shares-holders', action: 'create', entityType: 'shareholders', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Shareholder and wallet created.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Shareholder already exists.' }, { status: 409 });
    console.error('[api/admin/shares-holders:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('shareholders.manage');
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
    if (d.full_name !== undefined) push('full_name', d.full_name);
    if (d.email !== undefined) push('email', d.email || null);
    if (d.phone !== undefined) push('phone', normalizePhone(d.phone));
    if (d.national_id !== undefined) push('national_id', d.national_id || null);
    if (d.address !== undefined) push('address', d.address || null);
    if (d.joined_date !== undefined && d.joined_date) push('joined_date', d.joined_date, '::date');
    if (d.status !== undefined) push('status', d.status);
    if (d.notes !== undefined) push('notes', d.notes || null);

    vals.push(d.id);
    const res = await query(
      `UPDATE shareholders SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL RETURNING *`,
      vals
    );
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Shareholder not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'shares-holders', action: 'update', entityType: 'shareholders', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Shareholder updated.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/shares-holders:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('shareholders.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });
    const res = await query(
      `UPDATE shareholders SET deleted_at = NOW(), status = 'inactive', updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id`,
      [id]
    );
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Shareholder not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'shares-holders', action: 'delete', entityType: 'shareholders', entityId: id, request });
    return NextResponse.json({ ok: true, message: 'Shareholder removed.', data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/shares-holders:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
