import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';
import { notifyShareholdersBySms } from '@/lib/alerts/shareholderSms';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  shareholder_id: z.string().uuid(),
  percentage: z.coerce.number().min(0).max(100),
  issued_date: z.string().trim().optional().or(z.literal('')),
  maturity_date: z.string().trim().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  percentage: z.coerce.number().min(0).max(100).optional(),
  maturity_date: z.string().trim().nullable().optional().or(z.literal('')),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;

    const search = (new URL(request.url).searchParams.get('search') || '').trim();
    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(s.share_code ILIKE $${i} OR COALESCE(s.certificate_number, '') ILIKE $${i} OR COALESCE(sh.full_name, '') ILIKE $${i})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [rowsRes, holdersRes, summaryRes] = await Promise.all([
      query(
        `SELECT s.id, s.share_code, s.shareholder_id, sh.full_name AS shareholder_name,
                sh.shareholder_code, s.percentage, s.certificate_number,
                s.issued_date, s.maturity_date, s.notes, s.created_at
         FROM shares s
         LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
         ${whereSql}
         ORDER BY s.issued_date DESC, s.created_at DESC
         LIMIT 200`,
        params
      ),
      query(
        `WITH sh_pct AS (
           SELECT shareholder_id, COALESCE(SUM(percentage), 0)::numeric(7,4) AS ownership_percentage
           FROM shares GROUP BY shareholder_id
         )
         SELECT sh.id, sh.shareholder_code, sh.full_name,
                COALESCE(p.ownership_percentage, 0)::numeric(7,4) AS ownership_percentage
         FROM shareholders sh
         LEFT JOIN sh_pct p ON p.shareholder_id = sh.id
         WHERE sh.deleted_at IS NULL AND sh.status = 'active'
         ORDER BY sh.full_name ASC`
      ),
      query(
        `SELECT COUNT(*)::int AS total_entries,
                COALESCE(SUM(s.percentage) FILTER (WHERE sh.deleted_at IS NULL AND sh.status = 'active'), 0)::numeric(7,4) AS total_percentage
         FROM shares s
         LEFT JOIN shareholders sh ON sh.id = s.shareholder_id`
      ),
    ]);

    const totalPct = Number(summaryRes.rows[0]?.total_percentage || 0);
    const remainingPct = Math.max(Number((100 - totalPct).toFixed(4)), 0);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        shareholders: holdersRes.rows,
        summary: {
          total_entries: Number(summaryRes.rows[0]?.total_entries || 0),
          total_percentage: totalPct,
          remaining_percentage: remainingPct,
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/shares:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      await client.query(`SELECT id FROM shareholders WHERE deleted_at IS NULL AND status = 'active' FOR UPDATE`);
      const shRes = await client.query(`SELECT id, full_name FROM shareholders WHERE id = $1 AND deleted_at IS NULL LIMIT 1`, [d.shareholder_id]);
      if (!shRes.rows[0]) {
        const err = new Error('Shareholder not found.');
        err.status = 404;
        throw err;
      }

      if (d.percentage > 0) {
        const totRes = await client.query(
          `SELECT COALESCE(SUM(s.percentage) FILTER (WHERE sh.deleted_at IS NULL AND sh.status = 'active'), 0)::numeric(7,4) AS total_pct
           FROM shares s
           LEFT JOIN shareholders sh ON sh.id = s.shareholder_id`
        );
        const used = Number(totRes.rows[0]?.total_pct || 0);
        if (used + d.percentage > 100.0001) {
          const remaining = Math.max(Number((100 - used).toFixed(4)), 0);
          const err = new Error(`Total allocated share percentage cannot exceed 100%. Remaining: ${remaining}%.`);
          err.status = 422;
          err.code = 'OWNERSHIP_EXCEEDED';
          throw err;
        }
      }

      const sRes = await client.query(
        `INSERT INTO shares
           (share_code, shareholder_id, percentage, certificate_number, issued_date, maturity_date, notes, approved_by, approved_by_type, approved_at)
         VALUES ($1,$2,$3,$4,COALESCE($5::date, CURRENT_DATE),$6::date,$7,$8,'admin',NOW())
         RETURNING *`,
        [
          makeCode('SHR'),
          d.shareholder_id,
          d.percentage,
          makeCode('CERT'),
          d.issued_date || null,
          d.maturity_date || null,
          d.notes || null,
          auth.admin.id,
        ]
      );
      return sRes.rows[0];
    });

    await logAdminActivity({ account: auth.admin, module: 'shares', action: 'create', entityType: 'shares', entityId: created.id, request });
    await notifyShareholdersBySms({
      eventType: 'share_issued',
      message: `Share updated: ${created.share_code} issued at ${Number(created.percentage).toFixed(2)}% ownership.`,
    });
    return NextResponse.json({ ok: true, message: 'Share record created.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/admin/shares:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const curRes = await client.query(`SELECT * FROM shares WHERE id = $1 FOR UPDATE`, [d.id]);
      const cur = curRes.rows[0];
      if (!cur) return null;

      if (d.percentage !== undefined && d.percentage !== Number(cur.percentage)) {
        const totRes = await client.query(
          `SELECT COALESCE(SUM(s.percentage) FILTER (WHERE sh.deleted_at IS NULL AND sh.status = 'active'), 0)::numeric(7,4) AS total_pct
           FROM shares s
           LEFT JOIN shareholders sh ON sh.id = s.shareholder_id
           WHERE s.id <> $1`,
          [d.id]
        );
        const others = Number(totRes.rows[0]?.total_pct || 0);
        if (others + d.percentage > 100.0001) {
          const remaining = Math.max(Number((100 - others).toFixed(4)), 0);
          const err = new Error(`Total allocated share percentage cannot exceed 100%. Max for this entry: ${remaining}%.`);
          err.status = 422;
          err.code = 'OWNERSHIP_EXCEEDED';
          throw err;
        }
      }

      const sets = ['updated_at = NOW()'];
      const vals = [];
      if (d.percentage !== undefined) { vals.push(d.percentage); sets.push(`percentage = $${vals.length}`); }
      if (d.maturity_date !== undefined) { vals.push(d.maturity_date || null); sets.push(`maturity_date = $${vals.length}::date`); }
      if (d.notes !== undefined) { vals.push(d.notes || null); sets.push(`notes = $${vals.length}`); }
      vals.push(d.id);

      const res = await client.query(`UPDATE shares SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING *`, vals);
      return res.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Share record not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'shares', action: 'update', entityType: 'shares', entityId: d.id, request });
    await notifyShareholdersBySms({
      eventType: 'share_updated',
      message: `Share ${updated.share_code} updated to ${Number(updated.percentage).toFixed(2)}% ownership.`,
    });
    return NextResponse.json({ ok: true, message: 'Share updated.', data: updated });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/admin/shares:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });
    const res = await query(`DELETE FROM shares WHERE id = $1 RETURNING id`, [id]);
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Share record not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'shares', action: 'delete', entityType: 'shares', entityId: id, request });
    await notifyShareholdersBySms({
      eventType: 'share_removed',
      message: `A share allocation (ID: ${id.slice(0, 8)}) was removed/redeemed by admin.`,
    });
    return NextResponse.json({ ok: true, message: 'Share record deleted.', data: { deleted: true } });
  } catch (err) {
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Cannot delete share referenced by another record.' }, { status: 409 });
    console.error('[api/admin/shares:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
