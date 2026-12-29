import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

const replySchema = z.object({
  reply_text: z.string().trim().min(1).max(5000),
  status: z.enum(['in_progress', 'replied', 'resolved', 'spam', 'closed']).default('replied'),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT id, request_code, branch_id, contact_type, full_name, email, phone, subject, message, status,
              reply_text, replied_by, replied_by_type, replied_at, ip_address::text AS ip_address, created_at, updated_at
       FROM contacts WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Contact not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const res = await query(
      `UPDATE contacts SET reply_text = $1, status = $2, replied_by = $3, replied_by_type = 'admin', replied_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND deleted_at IS NULL
       RETURNING id, request_code, full_name, status, reply_text, replied_by, replied_by_type, replied_at`,
      [parsed.data.reply_text, parsed.data.status, auth.admin.id, id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Contact not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE contacts SET deleted_at = NOW() WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
