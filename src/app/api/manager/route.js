import { NextResponse } from 'next/server';
import { requireManagerPermission, requireManager, logManagerActivity } from '@/lib/middlewares/manager';
export async function GET() {
  const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const account = auth.manager;
  return NextResponse.json({ ok: true, data: [] });
}

