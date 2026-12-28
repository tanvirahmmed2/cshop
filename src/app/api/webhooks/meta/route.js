import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { query, withTransaction } from '@/lib/database/db';
import { META_APP_SECRET, META_WEBHOOK_VERIFY_TOKEN } from '@/lib/database/secret';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && META_WEBHOOK_VERIFY_TOKEN && token === META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge || '', { status: 200 });
  }
  return NextResponse.json({ ok: false, error: 'Webhook verification failed.' }, { status: 403 });
}

export async function POST(request) {
  try {
    const rawBody = await request.text();
    if (META_APP_SECRET) {
      const sig = request.headers.get('x-hub-signature-256') || '';
      const expected = `sha256=${crypto.createHmac('sha256', META_APP_SECRET).update(rawBody).digest('hex')}`;
      if (sig && sig.length === expected.length && !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        return NextResponse.json({ ok: false, error: 'Invalid webhook signature.' }, { status: 401 });
      }
    }

    const payload = JSON.parse(rawBody || '{}');
    const objectType = payload.object;
    const entries = Array.isArray(payload.entry) ? payload.entry : [];

    for (const entry of entries) {
      // WhatsApp Cloud API format
      if (objectType === 'whatsapp_business_account') {
        for (const change of entry.changes || []) {
          const msgs = change?.value?.messages || [];
          const contact = change?.value?.contacts?.[0];
          for (const m of msgs) {
            const from = m.from;
            const text = m?.text?.body || `[${m.type || 'message'}]`;
            await withTransaction(async (client) => {
              const chatRes = await client.query(
                `INSERT INTO meta_chats (platform, external_thread_id, external_user_id, external_name, external_phone, unread_count, last_message_preview, last_message_at)
                 VALUES ('whatsapp', $1, $1, $2, $1, 1, $3, NOW())
                 ON CONFLICT (platform, external_thread_id) DO UPDATE SET
                   external_name = COALESCE(EXCLUDED.external_name, meta_chats.external_name),
                   unread_count = meta_chats.unread_count + 1,
                   last_message_preview = EXCLUDED.last_message_preview,
                   last_message_at = NOW(),
                   updated_at = NOW()
                 RETURNING id`,
                [from, contact?.profile?.name || from, text.slice(0, 200)]
              );
              await client.query(
                `INSERT INTO meta_chat_messages (meta_chat_id, external_message_id, direction, sender_type, message_type, body, raw_payload)
                 VALUES ($1, $2, 'inbound', 'customer', $3, $4, $5::jsonb)
                 ON CONFLICT (external_message_id) DO NOTHING`,
                [chatRes.rows[0].id, m.id || null, m.type || 'text', text, JSON.stringify(m)]
              );
            });
          }
        }
      } else if (objectType === 'page' || objectType === 'instagram') {
        const platform = objectType === 'instagram' ? 'instagram' : 'facebook';
        for (const ev of entry.messaging || []) {
          const senderId = ev?.sender?.id;
          const msgObj = ev?.message;
          if (!senderId || !msgObj || msgObj.is_echo) continue;
          const text = msgObj.text || '[media]';
          await withTransaction(async (client) => {
            const chatRes = await client.query(
              `INSERT INTO meta_chats (platform, external_thread_id, external_user_id, external_name, unread_count, last_message_preview, last_message_at)
               VALUES ($1, $2, $2, $2, 1, $3, NOW())
               ON CONFLICT (platform, external_thread_id) DO UPDATE SET
                 unread_count = meta_chats.unread_count + 1,
                 last_message_preview = EXCLUDED.last_message_preview,
                 last_message_at = NOW(),
                 updated_at = NOW()
               RETURNING id`,
              [platform, senderId, text.slice(0, 200)]
            );
            await client.query(
              `INSERT INTO meta_chat_messages (meta_chat_id, external_message_id, direction, sender_type, message_type, body, raw_payload)
               VALUES ($1, $2, 'inbound', 'customer', 'text', $3, $4::jsonb)
               ON CONFLICT (external_message_id) DO NOTHING`,
              [chatRes.rows[0].id, msgObj.mid || null, text, JSON.stringify(ev)]
            );
          });
        }
      }
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[api/webhooks/meta:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Webhook processing error.' }, { status: 500 });
  }
}
