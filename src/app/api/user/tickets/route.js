import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logUserActivity, requireUser } from '@/lib/middlewares/user';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  category: z.enum(['general', 'order', 'payment', 'delivery', 'return_refund', 'product', 'account', 'technical', 'other']).default('general'),
  subject: z.string().trim().min(3).max(200),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  message: z.string().trim().min(3, 'Please describe your issue.').max(5000),
});

export async function GET(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const ticketId = new URL(request.url).searchParams.get('ticket_id');
    if (ticketId) {
      const [tRes, mRes] = await Promise.all([
        query(`SELECT id, ticket_number, category, subject, priority, status, created_at FROM tickets WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL LIMIT 1`, [ticketId, auth.user.id]),
        query(`SELECT id, sender_type, message, created_at FROM ticket_messages WHERE ticket_id = $1 AND is_internal_note = FALSE ORDER BY created_at ASC`, [ticketId]),
      ]);
      if (!tRes.rows[0]) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, data: { ticket: tRes.rows[0], messages: mRes.rows } });
    }

    const res = await query(
      `SELECT id, ticket_number, category, subject, priority, status, created_at, updated_at
       FROM tickets WHERE user_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [auth.user.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);

    if (body?.ticket_id && body?.message) {
      const tRes = await query(`SELECT id FROM tickets WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL LIMIT 1`, [body.ticket_id, auth.user.id]);
      if (!tRes.rows[0]) return NextResponse.json({ ok: false, error: 'Ticket not found.' }, { status: 404 });
      const msgRes = await query(
        `INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, message) VALUES ($1,'user',$2,$3) RETURNING id, sender_type, message, created_at`,
        [body.ticket_id, auth.user.id, String(body.message).trim().slice(0, 5000)]
      );
      return NextResponse.json({ ok: true, data: msgRes.rows[0] }, { status: 201 });
    }

    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const ticket = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO tickets (ticket_number, user_id, category, subject, priority, status)
         VALUES ($1,$2,$3,$4,$5,'open')
         RETURNING id, ticket_number, category, subject, priority, status, created_at`,
        [makeCode('TKT'), auth.user.id, d.category, d.subject, d.priority]
      );
      await client.query(
        `INSERT INTO ticket_messages (ticket_id, sender_type, sender_id, message) VALUES ($1,'user',$2,$3)`,
        [res.rows[0].id, auth.user.id, d.message]
      );
      return res.rows[0];
    });
    await logUserActivity({ account: auth.user, module: 'tickets', action: 'create', entityType: 'tickets', entityId: ticket.id, request });
    return NextResponse.json({ ok: true, message: 'Support ticket created.', data: ticket }, { status: 201 });
  } catch (err) {
    console.error('[api/user/tickets:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
