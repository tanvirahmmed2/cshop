import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('mails.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, branch_id, direction, from_email, to_emails, subject, body_html, body_text,
              status, error_message, is_read, sent_by, sent_by_type, sent_at, created_at
       FROM mails WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Mail not found.' }, { status: 404 });
    if (!res.rows[0].is_read) {
      await query(`UPDATE mails SET is_read = TRUE WHERE id = $1`, [id]).catch(() => {});
    }
    return NextResponse.json({ ok: true, data: { ...res.rows[0], is_read: true } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/mails/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('mails.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE mails SET deleted_at = NOW() WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
