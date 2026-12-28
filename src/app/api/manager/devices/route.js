import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, owner_id, owner_type, device_name, device_type, browser, os, last_ip::text AS last_ip, is_trusted, is_blocked, last_seen_at
       FROM devices WHERE (owner_id = $1 AND owner_type = 'manager') OR (branch_id = $2)
       ORDER BY last_seen_at DESC LIMIT 100`,
      [auth.manager.id, auth.manager.branch_id || null]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
