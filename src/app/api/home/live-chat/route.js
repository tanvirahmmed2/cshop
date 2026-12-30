import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { LIVE_CHAT_COOKIE } from '@/lib/database/secret';
import { normalizePhone } from '@/lib/phone';

const messageSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty.').max(2000),
  guest_name: z.string().trim().max(150).optional().or(z.literal('')),
  guest_phone: z.string().trim().max(30).optional().or(z.literal('')),
  guest_email: z.string().trim().max(255).optional().or(z.literal('')),
});

function parseClientInfo(request) {
  const fwd = request.headers.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0].trim() || request.headers.get('x-real-ip') || null;
  const userAgent = request.headers.get('user-agent') || '';
  const deviceInfo = {
    platform: request.headers.get('sec-ch-ua-platform')?.replace(/"/g, '') || null,
    mobile: request.headers.get('sec-ch-ua-mobile') === '?1',
    language: request.headers.get('accept-language')?.split(',')[0] || null,
    user_agent: userAgent.slice(0, 500),
  };
  return { ip: ip || null, userAgent: userAgent.slice(0, 500), deviceInfo };
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(LIVE_CHAT_COOKIE)?.value;
    if (!token) {
      return NextResponse.json({ ok: true, data: { chat: null, messages: [] } });
    }

    const chatRes = await query(
      `SELECT id, guest_name, status, ip_address, expires_at, last_message_at, created_at
       FROM live_chats
       WHERE guest_token = $1 AND expires_at > NOW() AND status <> 'closed'
       LIMIT 1`,
      [token]
    );
    const chat = chatRes.rows[0];
    if (!chat) {
      return NextResponse.json({ ok: true, data: { chat: null, messages: [] } });
    }

    const msgRes = await query(
      `SELECT id, chat_id, sender_type, message, is_read, created_at
       FROM live_chat_messages
       WHERE chat_id = $1
       ORDER BY created_at ASC`,
      [chat.id]
    );

    return NextResponse.json({ ok: true, data: { chat, messages: msgRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/home/live-chat:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = messageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }

    const cookieStore = await cookies();
    let token = cookieStore.get(LIVE_CHAT_COOKIE)?.value || '';
    const { ip, userAgent, deviceInfo } = parseClientInfo(request);

    let chat = null;
    if (token) {
      const existing = await query(
        `SELECT id, guest_token, status, expires_at
         FROM live_chats
         WHERE guest_token = $1 AND expires_at > NOW() AND status <> 'closed'
         LIMIT 1`,
        [token]
      );
      chat = existing.rows[0] || null;
    }

    let isNew = false;
    const result = await withTransaction(async (client) => {
      if (!chat) {
        isNew = true;
        token = crypto.randomBytes(32).toString('hex');
        const createdRes = await client.query(
          `INSERT INTO live_chats
             (guest_name, guest_email, guest_phone, guest_token, ip_address, user_agent, device_info, status, expires_at, last_message_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'open', NOW() + INTERVAL '24 hours', NOW())
           RETURNING id, guest_name, status, expires_at, last_message_at, created_at`,
          [
            parsed.data.guest_name || null,
            parsed.data.guest_email || null,
            normalizePhone(parsed.data.guest_phone),
            token,
            ip,
            userAgent,
            JSON.stringify(deviceInfo),
          ]
        );
        chat = createdRes.rows[0];
      } else {
        await client.query(
          `UPDATE live_chats SET last_message_at = NOW(), ip_address = COALESCE($2, ip_address), updated_at = NOW() WHERE id = $1`,
          [chat.id, ip]
        );
      }

      const msgRes = await client.query(
        `INSERT INTO live_chat_messages (chat_id, sender_type, message)
         VALUES ($1, 'guest', $2)
         RETURNING id, chat_id, sender_type, message, is_read, created_at`,
        [chat.id, parsed.data.message]
      );
      return { chat, message: msgRes.rows[0] };
    });

    if (isNew) {
      cookieStore.set(LIVE_CHAT_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 24 * 60 * 60,
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });
    }

    return NextResponse.json({ ok: true, data: result }, { status: isNew ? 201 : 200 });
  } catch (err) {
    console.error('[api/home/live-chat:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
