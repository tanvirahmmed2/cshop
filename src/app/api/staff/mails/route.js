import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, direction, from_email, to_emails, subject, status, is_read, sent_at, created_at
       FROM mails WHERE deleted_at IS NULL AND ((sent_by = $1 AND sent_by_type = 'staff') OR (branch_id = $2 AND direction = 'internal'))
       ORDER BY created_at DESC LIMIT 100`,
      [auth.staff.id, auth.staff.branch_id || null]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
