import { NextResponse } from 'next/server';
import { getRedisStatus } from '@/lib/database/redis';
import { requireAdmin } from '@/lib/middlewares/admin';

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;

    const status = await getRedisStatus();
    return NextResponse.json({ ok: true, data: status }, { status: status.connected || !status.configured ? 200 : 503 });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/health/redis:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Failed to check Redis health.' }, { status: 500 });
  }
}
