import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  id: z.string().uuid(),
  is_trusted: z.boolean().optional(),
  is_blocked: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('security.manage');
    if (!auth.ok) return auth.response;
    const ownerType = (new URL(request.url).searchParams.get('owner_type') || '').trim();
    const clauses = [];
    const params = [];
    if (ownerType) { params.push(ownerType); clauses.push(`d.owner_type = $${params.length}`); }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(
      `SELECT d.id, d.owner_id, d.owner_type, d.branch_id, b.name AS branch_name, d.device_fingerprint,
              d.device_name, d.device_type, d.browser, d.os, d.last_ip::text AS last_ip,
              d.is_trusted, d.is_blocked, d.last_seen_at, d.created_at
       FROM devices d LEFT JOIN branches b ON b.id = d.branch_id
       ${whereSql}
       ORDER BY d.last_seen_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/devices:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('security.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE devices SET is_trusted = COALESCE($1, is_trusted), is_blocked = COALESCE($2, is_blocked), updated_at = NOW()
       WHERE id = $3 RETURNING id, device_name, is_trusted, is_blocked, updated_at`,
      [d.is_trusted ?? null, d.is_blocked ?? null, d.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Device not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'devices', action: 'update', entityType: 'devices', entityId: d.id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
