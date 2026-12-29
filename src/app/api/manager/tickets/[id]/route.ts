import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({
  message: z.string().trim().min(1).max(5000),
  status: z.enum(['open', 'in_progress', 'awaiting_user', 'resolved', 'closed', 'reopened']).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const [tRes, mRes] = await Promise.all([
      query(`SELECT * FROM tickets WHERE id = $1 AND deleted_at IS NULL AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`, [id, branchId]),
      query(`SELECT id, sender_type, sender_id, message, is_internal_note, created_at FROM ticket_messages WHERE ticket_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (!tRes.rows[0]) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { ticket: tRes.rows[0], messages: mRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const auth = await requireManagerPermission('tickets.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const saved = await withTransaction(async (client) => {
      const check = await client.query(`SELECT id FROM tickets WHERE id = $1 AND deleted_at IS NULL AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`, [id, branchId]);
      if (!check.rows[0]) return null;
      const mRes = await client.query(`INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, message) VALUES ($1,'manager',$2,$3) RETURNING *`, [id, auth.manager.id, parsed.data.message]);
      await client.query(`UPDATE tickets SET response = $2, status = COALESCE($3, status), responded_by = $4, responded_by_type = 'manager', responded_at = NOW(), updated_at = NOW() WHERE id = $1`, [id, parsed.data.message, parsed.data.status || null, auth.manager.id]);
      return mRes.rows[0];
    });
    if (!saved) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'tickets', action: 'reply', entityType: 'tickets', entityId: id, request });
    return NextResponse.json({ ok: true, data: saved }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
