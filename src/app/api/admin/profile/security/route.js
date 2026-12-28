import { NextResponse } from 'next/server';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';
export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    return NextResponse.json({ ok: true, data: account });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

