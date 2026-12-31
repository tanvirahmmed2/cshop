import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, request_code, contact_type, full_name, email, phone, subject, message, status, reply_text, replied_by_type, replied_at, created_at
       FROM contacts WHERE contact_type = 'request' AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
