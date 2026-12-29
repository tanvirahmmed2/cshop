import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireAdmin } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  id: z.string().uuid(),
  is_read: z.boolean().optional(),
  is_resolved: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const severity = (searchParams.get('severity') || '').trim();
    const resolved = searchParams.get('is_resolved');
    const clauses = [];
    const params = [];
    if (severity) { params.push(severity); clauses.push(`a.severity = $${params.length}`); }
    if (resolved === 'true' || resolved === 'false') { params.push(resolved === 'true'); clauses.push(`a.is_resolved = $${params.length}`); }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(
      `SELECT a.id, a.branch_id, b.name AS branch_name, a.alert_type, a.severity, a.title, a.message,
              a.entity_type, a.entity_id, a.is_read, a.is_resolved, a.resolved_by, a.resolved_at, a.created_at
       FROM alerts a LEFT JOIN branches b ON b.id = a.branch_id
       ${whereSql}
       ORDER BY a.created_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/alerts:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE alerts
       SET is_read = COALESCE($1, is_read),
           is_resolved = COALESCE($2, is_resolved),
           resolved_by = CASE WHEN $2 = TRUE THEN $3 ELSE resolved_by END,
           resolved_at = CASE WHEN $2 = TRUE THEN NOW() ELSE resolved_at END
       WHERE id = $4
       RETURNING id, title, is_read, is_resolved, resolved_at`,
      [d.is_read ?? null, d.is_resolved ?? null, auth.admin.id, d.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Alert not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
