import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { META_API_VERSION, META_INSTAGRAM_ACCESS_TOKEN, META_PAGE_ACCESS_TOKEN, META_WHATSAPP_PHONE_ID, META_WHATSAPP_TOKEN } from '@/lib/database/secret';
import { logStaffActivity, requireStaffPermission } from '@/lib/middlewares/staff';

const replySchema = z.object({ meta_chat_id: z.string().uuid(), body: z.string().trim().min(1).max(2000) });

export async function GET(request) {
  try {
    const auth = await requireStaffPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const chatId = new URL(request.url).searchParams.get('chat_id');
    if (chatId) {
      const [c, m] = await Promise.all([
        query(`SELECT id, platform, external_name, status FROM meta_chats WHERE id = $1 LIMIT 1`, [chatId]),
        query(`SELECT id, direction, sender_type, body, sent_at FROM meta_chat_messages WHERE meta_chat_id = $1 ORDER BY sent_at ASC`, [chatId]),
      ]);
      return NextResponse.json({ ok: true, data: { chat: c.rows[0] || null, messages: m.rows } });
    }
    const res = await query(`SELECT id, platform, external_thread_id, external_name, status, last_message_preview, last_message_at FROM meta_chats ORDER BY COALESCE(last_message_at, created_at) DESC LIMIT 100`);
    return NextResponse.json({ ok: true, data: res.rows, meta: { configured: { facebook: Boolean(META_PAGE_ACCESS_TOKEN), instagram: Boolean(META_INSTAGRAM_ACCESS_TOKEN), whatsapp: Boolean(META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID) } } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireStaffPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const msg = await withTransaction(async (client) => {
      const r = await client.query(`INSERT INTO meta_chat_messages (meta_chat_id, direction, sender_type, sender_id, message_type, body) VALUES ($1,'outbound','staff',$2,'text',$3) RETURNING *`, [parsed.data.meta_chat_id, auth.staff.id, parsed.data.body]);
      await client.query(`UPDATE meta_chats SET last_message_preview = $2, last_message_at = NOW(), updated_at = NOW() WHERE id = $1`, [parsed.data.meta_chat_id, parsed.data.body.slice(0, 200)]);
      return r.rows[0];
    });
    await logStaffActivity({ account: auth.staff, module: 'meta-chats', action: 'reply', entityType: 'meta_chats', entityId: parsed.data.meta_chat_id, request });
    return NextResponse.json({ ok: true, data: msg, meta: { version: META_API_VERSION } }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
