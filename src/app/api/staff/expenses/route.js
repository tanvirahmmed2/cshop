import { NextResponse } from 'next/server';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    return NextResponse.json(
      { ok: false, error: 'Only administrators and managers can access expenses.' },
      { status: 403 }
    );
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST() {
  return NextResponse.json(
    { ok: false, error: 'Only administrators and managers can create expenses.' },
    { status: 403 }
  );
}
