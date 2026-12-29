import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({
  id: z.string().uuid(),
  reply_text: z.string().trim().min(1).max(5000),
  status: z.enum(['in_progress', 'replied', 'resolved', 'spam', 'closed']).default('replied'),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT id, request_code, branch_id, contact_type, full_name, email, phone, subject, message,
              status, reply_text, replied_by, replied_by_type, replied_at, created_at
       FROM contacts
       WHERE contact_type = 'request' AND deleted_at IS NULL AND (branch_id = $1 OR branch_id IS NULL)
       ORDER BY created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireManagerPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE contacts SET reply_text = $1, status = $2, replied_by = $3, replied_by_type = 'manager', replied_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND contact_type = 'request' AND deleted_at IS NULL AND (branch_id = $5 OR branch_id IS NULL)
       RETURNING id, request_code, status, reply_text, replied_by, replied_by_type, replied_at`,
      [d.reply_text, d.status, auth.manager.id, d.id, branchId]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Request not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
