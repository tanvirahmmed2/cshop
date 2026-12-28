import { NextResponse } from 'next/server';
import { requireStaffPermission, requireStaff, logStaffActivity } from '@/lib/middlewares/staff';
export async function GET() {
  const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const account = auth.staff;
  return NextResponse.json({ ok: true, data: [] });
}

