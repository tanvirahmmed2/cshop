import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logStaffActivity, requireStaffPermission } from '@/lib/middlewares/staff';

const replySchema = z.object({ chat_id: z.string().uuid(), message: z.string().trim().min(1).max(2000) });

export async function GET(request) {
  try {
    const auth = await requireStaffPermission('live_chats.manage');
    if (!auth.ok) return auth.response;
    const chatId = new URL(request.url).searchParams.get('chat_id');
    if (chatId) {
      const [c, m] = await Promise.all([
        query(`SELECT id, guest_name, ip_address::text AS ip_address, user_agent, status, expires_at, created_at FROM live_chats WHERE id = $1 LIMIT 1`, [chatId]),
        query(`SELECT id, sender_type, message, created_at FROM live_chat_messages WHERE chat_id = $1 ORDER BY created_at ASC`, [chatId]),
      ]);
      return NextResponse.json({ ok: true, data: { chat: c.rows[0] || null, messages: m.rows } });
    }
    const res = await query(
      `SELECT id, guest_name, ip_address::text AS ip_address, status, expires_at, last_message_at, created_at,
              (SELECT message FROM live_chat_messages m WHERE m.chat_id = live_chats.id ORDER BY m.created_at DESC LIMIT 1) AS last_message
       FROM live_chats ORDER BY COALESCE(last_message_at, created_at) DESC LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaffPermission('live_chats.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const msg = await withTransaction(async (client) => {
      const r = await client.query(`INSERT INTO live_chat_messages (chat_id, sender_type, sender_id, message, is_read) VALUES ($1,'staff',$2,$3,TRUE) RETURNING *`, [parsed.data.chat_id, auth.staff.id, parsed.data.message]);
      await client.query(`UPDATE live_chats SET status = 'active', assigned_to = $2, assigned_to_type = 'staff', last_message_at = NOW(), updated_at = NOW() WHERE id = $1`, [parsed.data.chat_id, auth.staff.id]);
      return r.rows[0];
    });
    await logStaffActivity({ account: auth.staff, module: 'live-chats', action: 'reply', entityType: 'live_chats', entityId: parsed.data.chat_id, request });
    return NextResponse.json({ ok: true, data: msg }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
