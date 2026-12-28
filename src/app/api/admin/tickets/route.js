import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const replySchema = z.object({
  id: z.string().uuid(),
  response: z.string().trim().min(1).max(5000),
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed', 'reopened']).default('awaiting_user'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || '').trim();
    const clauses = ['t.deleted_at IS NULL'];
    const params = [];
    if (status) { params.push(status); clauses.push(`t.status = $${params.length}`); }
    const res = await query(
      `SELECT t.id, t.ticket_number, t.branch_id, b.name AS branch_name, t.user_id, u.full_name AS user_name,
              t.category, t.subject, t.priority, t.status, t.response, t.responded_by, t.responded_by_type,
              t.responded_at, t.resolved_at, t.created_at
       FROM tickets t
       LEFT JOIN branches b ON b.id = t.branch_id
       LEFT JOIN users u ON u.id = t.user_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY t.created_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/tickets:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const updated = await withTransaction(async (client) => {
      const tRes = await client.query(
        `UPDATE tickets
         SET response = $1, status = $2, responded_by = $3, responded_by_type = 'admin', responded_at = NOW(),
             resolved_at = CASE WHEN $2 = 'resolved' THEN NOW() ELSE resolved_at END,
             closed_at = CASE WHEN $2 = 'closed' THEN NOW() ELSE closed_at END, updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL
         RETURNING id, ticket_number, subject, status, response, responded_at`,
        [d.response, d.status, auth.admin.id, d.id]
      );
      if (!tRes.rows[0]) return null;
      await client.query(
        `INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, message) VALUES ($1,'admin',$2,$3)`,
        [d.id, auth.admin.id, d.response]
      );
      return tRes.rows[0];
    });
    if (!updated) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'tickets', action: 'reply', entityType: 'tickets', entityId: d.id, request });
    return NextResponse.json({ ok: true, data: updated });
  } catch (err) {
    console.error('[api/admin/tickets:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
