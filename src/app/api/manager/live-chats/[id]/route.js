import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({ message: z.string().trim().min(1).max(2000), status: z.enum(['open', 'active', 'waiting', 'closed']).optional() });

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('live_chats.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const [chatRes, msgRes] = await Promise.all([
      query(`SELECT id, branch_id, guest_name, ip_address::text AS ip_address, user_agent, device_info, status, expires_at, last_message_at, created_at FROM live_chats WHERE id = $1 LIMIT 1`, [id]),
      query(`SELECT id, chat_id, sender_type, sender_id, message, is_read, created_at FROM live_chat_messages WHERE chat_id = $1 ORDER BY created_at ASC`, [id]),
    ]);
    if (!chatRes.rows[0]) return NextResponse.json({ ok: false, error: 'Live chat not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { chat: chatRes.rows[0], messages: msgRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const auth = await requireManagerPermission('live_chats.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const msg = await withTransaction(async (client) => {
      const mRes = await client.query(`INSERT INTO live_chat_messages (chat_id, sender_type, sender_id, message, is_read) VALUES ($1,'manager',$2,$3,TRUE) RETURNING *`, [id, auth.manager.id, parsed.data.message]);
      await client.query(`UPDATE live_chats SET status = COALESCE($2, 'active'), assigned_to = $3, assigned_to_type = 'manager', last_message_at = NOW(), updated_at = NOW() WHERE id = $1`, [id, parsed.data.status || null, auth.manager.id]);
      return mRes.rows[0];
    });
    await logManagerActivity({ account: auth.manager, module: 'live-chats', action: 'reply', entityType: 'live_chats', entityId: id, request });
    return NextResponse.json({ ok: true, data: msg }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
