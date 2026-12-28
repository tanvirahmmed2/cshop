import { NextResponse } from 'next/server';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';
export async function GET() {
  const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const account = auth.admin;
  return NextResponse.json({ ok: true, data: [] });
}

