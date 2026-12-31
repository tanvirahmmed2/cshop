import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaff } from '@/lib/middlewares/staff';

export async function GET(_request, { params }) {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, branch_id, direction, from_email, to_emails, subject, body_html, body_text, status, is_read, sent_at, created_at
       FROM mails WHERE id = $1 AND deleted_at IS NULL AND ((sent_by = $2 AND sent_by_type = 'staff') OR (branch_id = $3 AND direction = 'internal'))
       LIMIT 1`,
      [id, auth.staff.id, auth.staff.branch_id || null]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Mail not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
