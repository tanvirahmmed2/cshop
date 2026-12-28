import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManager } from '@/lib/middlewares/manager';

export async function GET(_request, { params }) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, branch_id, direction, from_email, to_emails, subject, body_html, body_text, status, is_read, sent_at, created_at
       FROM mails WHERE id = $1 AND deleted_at IS NULL AND (branch_id = $2 OR (sent_by = $3 AND sent_by_type = 'manager')) LIMIT 1`,
      [id, auth.manager.branch_id || null, auth.manager.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Mail not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
