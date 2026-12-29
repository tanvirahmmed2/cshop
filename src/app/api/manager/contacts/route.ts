import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({
  id: z.string().uuid(),
  reply_text: z.string().trim().min(1).max(5000),
  status: z.enum(['in_progress', 'replied', 'resolved', 'spam', 'closed']).default('replied'),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const manager = auth.manager;

    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;
    const status = (searchParams.get('status') || '').trim();

    const clauses = ['c.deleted_at IS NULL', '(c.branch_id = $1 OR c.branch_id IS NULL)'];
    const params = [manager.branch_id];
    if (status) { params.push(status); clauses.push(`c.status = $${params.length}`); }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM contacts c WHERE ${whereSql}`, params),
      query(
        `SELECT c.id, c.request_code, c.branch_id, c.contact_type, c.full_name, c.email, c.phone,
                c.subject, c.message, c.status, c.reply_text, c.replied_by, c.replied_by_type, c.replied_at, c.created_at
         FROM contacts c
         WHERE ${whereSql}
         ORDER BY c.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/contacts:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireManagerPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const manager = auth.manager;

    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `UPDATE contacts
       SET reply_text = $1, status = $2, replied_by = $3, replied_by_type = 'manager', replied_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND deleted_at IS NULL AND (branch_id = $5 OR branch_id IS NULL)
       RETURNING id, request_code, full_name, status, reply_text, replied_by, replied_by_type, replied_at`,
      [d.reply_text, d.status, manager.id, d.id, manager.branch_id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Contact not found.' }, { status: 404 });
    await logManagerActivity({ account: manager, module: 'contacts', action: 'reply', entityType: 'contacts', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Reply saved.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/manager/contacts:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
