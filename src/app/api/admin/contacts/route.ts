import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const replySchema = z.object({
  id: z.string().uuid(),
  reply_text: z.string().trim().min(1, 'Reply text is required.').max(5000),
  status: z.enum(['in_progress', 'replied', 'resolved', 'spam', 'closed']).default('replied'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const contactType = (searchParams.get('contact_type') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;

    const clauses = ['c.deleted_at IS NULL'];
    const params = [];
    if (contactType) { params.push(contactType); clauses.push(`c.contact_type = $${params.length}`); }
    if (status) { params.push(status); clauses.push(`c.status = $${params.length}`); }
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(c.request_code ILIKE $${i} OR c.full_name ILIKE $${i} OR COALESCE(c.email,'') ILIKE $${i} OR COALESCE(c.phone,'') ILIKE $${i} OR c.subject ILIKE $${i})`);
    }
    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM contacts c WHERE ${whereSql}`, params),
      query(
        `SELECT c.id, c.request_code, c.branch_id, b.name AS branch_name, c.contact_type,
                c.full_name, c.email, c.phone, c.subject, c.message, c.status,
                c.reply_text, c.replied_by, c.replied_by_type, c.replied_at, c.ip_address::text AS ip_address,
                c.created_at, c.updated_at
         FROM contacts c
         LEFT JOIN branches b ON b.id = c.branch_id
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
    console.error('[api/admin/contacts:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `UPDATE contacts
       SET reply_text = $1, status = $2, replied_by = $3, replied_by_type = 'admin', replied_at = NOW(), updated_at = NOW()
       WHERE id = $4 AND deleted_at IS NULL
       RETURNING id, request_code, full_name, status, reply_text, replied_by, replied_by_type, replied_at`,
      [d.reply_text, d.status, auth.admin.id, d.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Contact not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'contacts', action: 'reply', entityType: 'contacts', entityId: d.id, description: `Replied to contact ${res.rows[0].request_code}`, request });
    return NextResponse.json({ ok: true, message: 'Reply saved.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/contacts:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('contacts.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Contact id required.' }, { status: 400 });
    await query(`UPDATE contacts SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/contacts:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
