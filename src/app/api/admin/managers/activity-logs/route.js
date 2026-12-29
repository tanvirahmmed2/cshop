import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdminPermission('logs.view');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT l.id, l.manager_id, l.actor_name, b.name AS branch_name, l.module, l.action, l.description, l.ip_address::text AS ip_address, l.created_at
       FROM manager_activity_logs l LEFT JOIN branches b ON b.id = l.branch_id
       ORDER BY l.created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
