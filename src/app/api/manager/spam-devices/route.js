import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, device_fingerprint, ip_address::text AS ip_address, reason, threat_level, failed_attempts, is_active, created_at
       FROM spam_devices WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
