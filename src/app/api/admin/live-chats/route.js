import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const replySchema = z.object({
  chat_id: z.string().uuid(),
  message: z.string().trim().min(1).max(2000),
  status: z.enum(['open', 'active', 'waiting', 'closed']).optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('live_chats.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const chatId = searchParams.get('chat_id') || '';

    if (chatId) {
      const [chatRes, msgRes] = await Promise.all([
        query(
          `SELECT id, branch_id, guest_name, guest_email, guest_phone, ip_address::text AS ip_address,
                  user_agent, device_info, status, expires_at, last_message_at, created_at
           FROM live_chats WHERE id = $1 LIMIT 1`,
          [chatId]
        ),
        query(
          `SELECT id, chat_id, sender_type, sender_id, message, is_read, created_at
           FROM live_chat_messages WHERE chat_id = $1 ORDER BY created_at ASC`,
          [chatId]
        ),
      ]);
      if (!chatRes.rows[0]) return NextResponse.json({ ok: false, error: 'Live chat not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, data: { chat: chatRes.rows[0], messages: msgRes.rows } });
    }

    const res = await query(
      `SELECT c.id, c.guest_name, c.guest_phone, c.guest_email, c.ip_address::text AS ip_address,
              c.user_agent, c.device_info, c.status, c.expires_at, c.last_message_at, c.created_at,
              (SELECT m.message FROM live_chat_messages m WHERE m.chat_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
              (SELECT COUNT(*)::int FROM live_chat_messages m WHERE m.chat_id = c.id) AS message_count
       FROM live_chats c
       ORDER BY COALESCE(c.last_message_at, c.created_at) DESC
       LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/live-chats:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('live_chats.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const msg = await withTransaction(async (client) => {
      const mRes = await client.query(
        `INSERT INTO live_chat_messages (chat_id, sender_type, sender_id, message, is_read)
         VALUES ($1, 'admin', $2, $3, TRUE)
         RETURNING id, chat_id, sender_type, sender_id, message, is_read, created_at`,
        [d.chat_id, auth.admin.id, d.message]
      );
      await client.query(
        `UPDATE live_chats
         SET status = COALESCE($2, 'active'), assigned_to = $3, assigned_to_type = 'admin',
             last_message_at = NOW(), closed_at = CASE WHEN $2 = 'closed' THEN NOW() ELSE closed_at END, updated_at = NOW()
         WHERE id = $1`,
        [d.chat_id, d.status || null, auth.admin.id]
      );
      return mRes.rows[0];
    });
    await logAdminActivity({ account: auth.admin, module: 'live-chats', action: 'reply', entityType: 'live_chats', entityId: d.chat_id, request });
    return NextResponse.json({ ok: true, data: msg }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/live-chats:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
