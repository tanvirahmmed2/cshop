import { NextResponse } from 'next/server';
import { requireManagerPermission, requireManager, logManagerActivity } from '@/lib/middlewares/manager';
export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    return NextResponse.json({ ok: true, data: account });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

