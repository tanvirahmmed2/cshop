import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { META_API_VERSION, META_WHATSAPP_PHONE_ID, META_WHATSAPP_TOKEN } from '@/lib/database/secret';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({ meta_chat_id: z.string().uuid(), body: z.string().trim().min(1).max(2000) });

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const chatId = (new URL(request.url).searchParams.get('chat_id') || '').trim();
    if (chatId) {
      const [c, m] = await Promise.all([
        query(`SELECT id, platform, external_thread_id, external_name, external_phone, status, unread_count, last_message_at FROM meta_chats WHERE id = $1 AND platform = 'whatsapp' AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`, [chatId, branchId]),
        query(`SELECT id, direction, sender_type, body, media_url, sent_at FROM meta_chat_messages WHERE meta_chat_id = $1 ORDER BY sent_at ASC`, [chatId]),
      ]);
      return NextResponse.json({ ok: true, data: { chat: c.rows[0] || null, messages: m.rows } });
    }
    const res = await query(
      `SELECT id, platform, external_name, external_phone, status, unread_count, last_message_preview, last_message_at, created_at
       FROM meta_chats WHERE platform = 'whatsapp' AND (branch_id = $1 OR branch_id IS NULL)
       ORDER BY COALESCE(last_message_at, created_at) DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows, meta: { configured: Boolean(META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const cRes = await query(`SELECT id, external_phone FROM meta_chats WHERE id = $1 AND platform = 'whatsapp' AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`, [d.meta_chat_id, branchId]);
    if (!cRes.rows[0]) return NextResponse.json({ ok: false, error: 'Chat not found.' }, { status: 404 });
    let dispatched = false;
    let externalId = null;
    if (META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID && cRes.rows[0].external_phone) {
      try {
        const resp = await fetch(`https://graph.facebook.com/${META_API_VERSION || 'v21.0'}/${META_WHATSAPP_PHONE_ID}/messages`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${META_WHATSAPP_TOKEN}` },
          body: JSON.stringify({ messaging_product: 'whatsapp', to: cRes.rows[0].external_phone, text: { body: d.body } }),
        });
        const j = await resp.json().catch(() => ({}));
        dispatched = resp.ok; externalId = j?.messages?.[0]?.id || null;
      } catch {}
    }
    const saved = await withTransaction(async (client) => {
      const mRes = await client.query(`INSERT INTO meta_chat_messages (meta_chat_id, external_message_id, direction, sender_type, sender_id, message_type, body) VALUES ($1,$2,'outbound','manager',$3,'text',$4) RETURNING *`, [d.meta_chat_id, externalId, auth.manager.id, d.body]);
      await client.query(`UPDATE meta_chats SET last_message_preview = $2, last_message_at = NOW(), unread_count = 0, assigned_to = $3, assigned_to_type = 'manager', updated_at = NOW() WHERE id = $1`, [d.meta_chat_id, d.body.slice(0, 200), auth.manager.id]);
      return mRes.rows[0];
    });
    await logManagerActivity({ account: auth.manager, module: 'meta-chats', action: 'reply', entityType: 'meta_chats', entityId: d.meta_chat_id, request });
    return NextResponse.json({ ok: true, data: saved, meta: { dispatched_live: dispatched } }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
