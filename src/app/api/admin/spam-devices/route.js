import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  device_id: z.string().uuid().nullable().optional(),
  device_fingerprint: z.string().trim().max(255).optional().or(z.literal('')),
  ip_address: z.string().trim().max(60).optional().or(z.literal('')),
  reason: z.string().trim().min(2).max(1000),
  threat_level: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean(),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('security.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, device_id, device_fingerprint, ip_address::text AS ip_address, reason, threat_level,
              failed_attempts, is_active, blocked_until, blocked_by, blocked_by_type, created_at
       FROM spam_devices ORDER BY created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/spam-devices:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('security.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO spam_devices (device_id, device_fingerprint, ip_address, reason, threat_level, is_active, blocked_by, blocked_by_type)
       VALUES ($1,$2,NULLIF($3,'')::inet,$4,$5,TRUE,$6,'admin')
       RETURNING id, device_fingerprint, ip_address::text AS ip_address, reason, threat_level, is_active, created_at`,
      [d.device_id || null, d.device_fingerprint || null, d.ip_address || '', d.reason, d.threat_level, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'spam-devices', action: 'block', entityType: 'spam_devices', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/spam-devices:POST]', err.message);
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
    const res = await query(
      `UPDATE spam_devices SET is_active = $1, updated_at = NOW() WHERE id = $2 RETURNING id, is_active, updated_at`,
      [parsed.data.is_active, parsed.data.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
