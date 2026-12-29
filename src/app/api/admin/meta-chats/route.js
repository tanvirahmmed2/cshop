import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import {
  META_API_VERSION,
  META_INSTAGRAM_ACCESS_TOKEN,
  META_PAGE_ACCESS_TOKEN,
  META_WHATSAPP_PHONE_ID,
  META_WHATSAPP_TOKEN,
} from '@/lib/database/secret';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const replySchema = z.object({
  meta_chat_id: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

async function dispatchMetaReply(chat, bodyText) {
  const version = META_API_VERSION || 'v21.0';
  if (chat.platform === 'whatsapp' && META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID && chat.external_phone) {
    const res = await fetch(`https://graph.facebook.com/${version}/${META_WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${META_WHATSAPP_TOKEN}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: chat.external_phone, text: { body: bodyText } }),
    });
    const json = await res.json().catch(() => ({}));
    return { sent: res.ok, externalId: json?.messages?.[0]?.id || null, raw: json };
  }
  if (chat.platform === 'facebook' && META_PAGE_ACCESS_TOKEN && chat.external_user_id) {
    const res = await fetch(`https://graph.facebook.com/${version}/me/messages?access_token=${encodeURIComponent(META_PAGE_ACCESS_TOKEN)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: chat.external_user_id }, message: { text: bodyText } }),
    });
    const json = await res.json().catch(() => ({}));
    return { sent: res.ok, externalId: json?.message_id || null, raw: json };
  }
  if (chat.platform === 'instagram' && META_INSTAGRAM_ACCESS_TOKEN && chat.external_user_id) {
    const res = await fetch(`https://graph.facebook.com/${version}/me/messages?access_token=${encodeURIComponent(META_INSTAGRAM_ACCESS_TOKEN)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient: { id: chat.external_user_id }, message: { text: bodyText } }),
    });
    const json = await res.json().catch(() => ({}));
    return { sent: res.ok, externalId: json?.message_id || null, raw: json };
  }
  return { sent: false, externalId: null, raw: { note: 'Saved locally; configure META_* tokens in .env to dispatch live.' } };
}

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const platform = (searchParams.get('platform') || '').trim();
    const chatId = (searchParams.get('chat_id') || '').trim();

    if (chatId) {
      const [chatRes, msgRes] = await Promise.all([
        query(`SELECT id, platform, external_thread_id, external_user_id, external_name, external_phone, status, unread_count, last_message_at, created_at FROM meta_chats WHERE id = $1 LIMIT 1`, [chatId]),
        query(`SELECT id, meta_chat_id, direction, sender_type, sender_id, message_type, body, media_url, sent_at FROM meta_chat_messages WHERE meta_chat_id = $1 ORDER BY sent_at ASC`, [chatId]),
      ]);
      if (!chatRes.rows[0]) return NextResponse.json({ ok: false, error: 'Meta chat not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, data: { chat: chatRes.rows[0], messages: msgRes.rows } });
    }

    const clauses = [];
    const params = [];
    if (platform === 'facebook' || platform === 'instagram' || platform === 'whatsapp') {
      params.push(platform);
      clauses.push(`platform = $${params.length}`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(
      `SELECT id, platform, external_thread_id, external_user_id, external_name, external_phone,
              status, unread_count, last_message_preview, last_message_at, created_at
       FROM meta_chats ${whereSql}
       ORDER BY COALESCE(last_message_at, created_at) DESC
       LIMIT 100`,
      params
    );

    return NextResponse.json({
      ok: true,
      data: res.rows,
      meta: {
        configured: {
          facebook: Boolean(META_PAGE_ACCESS_TOKEN),
          instagram: Boolean(META_INSTAGRAM_ACCESS_TOKEN),
          whatsapp: Boolean(META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID),
        },
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/meta-chats:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = replySchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const chatRes = await query(`SELECT id, platform, external_user_id, external_phone FROM meta_chats WHERE id = $1 LIMIT 1`, [d.meta_chat_id]);
    const chat = chatRes.rows[0];
    if (!chat) return NextResponse.json({ ok: false, error: 'Meta chat not found.' }, { status: 404 });

    const dispatch = await dispatchMetaReply(chat, d.body).catch((e) => ({ sent: false, externalId: null, raw: { error: e.message } }));

    const saved = await withTransaction(async (client) => {
      const mRes = await client.query(
        `INSERT INTO meta_chat_messages (meta_chat_id, external_message_id, direction, sender_type, sender_id, message_type, body, raw_payload)
         VALUES ($1, $2, 'outbound', 'admin', $3, 'text', $4, $5::jsonb)
         RETURNING id, meta_chat_id, direction, sender_type, body, sent_at`,
        [chat.id, dispatch.externalId, auth.admin.id, d.body, JSON.stringify(dispatch.raw || {})]
      );
      await client.query(
        `UPDATE meta_chats SET last_message_preview = $2, last_message_at = NOW(), unread_count = 0, assigned_to = $3, assigned_to_type = 'admin', updated_at = NOW() WHERE id = $1`,
        [chat.id, d.body.slice(0, 200), auth.admin.id]
      );
      return mRes.rows[0];
    });

    await logAdminActivity({ account: auth.admin, module: 'meta-chats', action: 'reply', entityType: 'meta_chats', entityId: chat.id, request });
    return NextResponse.json({ ok: true, data: saved, meta: { dispatched_live: dispatch.sent } }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/meta-chats:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
