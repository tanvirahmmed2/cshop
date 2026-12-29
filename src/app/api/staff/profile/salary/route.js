import { NextResponse } from 'next/server';
import { requireStaffPermission, requireStaff, logStaffActivity } from '@/lib/middlewares/staff';
export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const account = auth.staff;
    return NextResponse.json({ ok: true, data: account });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

