import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({
  id: z.string().uuid(),
  response: z.string().trim().min(1).max(5000),
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed', 'reopened']).default('awaiting_user'),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const res = await query(
      `SELECT t.id, t.ticket_number, t.branch_id, t.user_id, u.full_name AS user_name, t.category, t.subject,
              t.priority, t.status, t.response, t.responded_at, t.created_at
       FROM tickets t LEFT JOIN users u ON u.id = t.user_id
       WHERE t.deleted_at IS NULL AND (t.branch_id = $1 OR t.branch_id IS NULL)
       ORDER BY t.created_at DESC LIMIT 100`,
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
    const auth = await requireManagerPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const updated = await withTransaction(async (client) => {
      const tRes = await client.query(
        `UPDATE tickets SET response = $1, status = $2, responded_by = $3, responded_by_type = 'manager', responded_at = NOW(), updated_at = NOW()
         WHERE id = $4 AND deleted_at IS NULL AND (branch_id = $5 OR branch_id IS NULL) RETURNING id, ticket_number, status, response, responded_at`,
        [d.response, d.status, auth.manager.id, d.id, branchId]
      );
      if (!tRes.rows[0]) return null;
      await client.query(`INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, message) VALUES ($1,'manager',$2,$3)`, [d.id, auth.manager.id, d.response]);
      return tRes.rows[0];
    });
    if (!updated) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'tickets', action: 'reply', entityType: 'tickets', entityId: d.id, request });
    return NextResponse.json({ ok: true, data: updated });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
