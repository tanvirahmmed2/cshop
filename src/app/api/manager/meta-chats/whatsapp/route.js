import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { META_API_VERSION, META_WHATSAPP_PHONE_ID, META_WHATSAPP_TOKEN } from '@/lib/database/secret';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const replySchema = z.object({
  meta_chat_id: z.string().uuid(),
  body: z.string().trim().min(1).max(2000),
});

const patchSchema = z.object({
  meta_chat_id: z.string().uuid(),
  status: z.enum(['open', 'pending', 'resolved', 'archived']).optional(),
  mark_read: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });

    const sp = new URL(request.url).searchParams;
    const chatId = (sp.get('chat_id') || '').trim();
    const search = (sp.get('search') || '').trim();
    const status = (sp.get('status') || '').trim();

    if (chatId) {
      const [c, m] = await Promise.all([
        query(
          `SELECT id, platform, external_thread_id, external_name, external_phone, status, unread_count, last_message_preview, last_message_at, created_at
           FROM meta_chats WHERE id = $1 AND platform = 'whatsapp' AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`,
          [chatId, branchId]
        ),
        query(
          `SELECT id, meta_chat_id, direction, sender_type, sender_id, message_type, body, media_url, sent_at
           FROM meta_chat_messages WHERE meta_chat_id = $1 ORDER BY sent_at ASC`,
          [chatId]
        ),
      ]);
      if (!c.rows[0]) return NextResponse.json({ ok: false, error: 'WhatsApp chat not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, data: { chat: c.rows[0], messages: m.rows } });
    }

    const clauses = [`platform = 'whatsapp'`, `(branch_id = $1 OR branch_id IS NULL)`];
    const params = [branchId];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(COALESCE(external_name, '') ILIKE $${i} OR COALESCE(external_phone, '') ILIKE $${i} OR external_thread_id ILIKE $${i} OR COALESCE(last_message_preview, '') ILIKE $${i})`);
    }
    if (status) {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }

    const [rowsRes, summaryRes] = await Promise.all([
      query(
        `SELECT id, platform, external_thread_id, external_name, external_phone, status, unread_count,
                last_message_preview, last_message_at, created_at
         FROM meta_chats
         WHERE ${clauses.join(' AND ')}
         ORDER BY COALESCE(last_message_at, created_at) DESC
         LIMIT 100`,
        params
      ),
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'open')::int AS open_count,
                COALESCE(SUM(unread_count), 0)::int AS unread_total
         FROM meta_chats WHERE platform = 'whatsapp' AND (branch_id = $1 OR branch_id IS NULL)`,
        [branchId]
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { configured: Boolean(META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID), summary: summaryRes.rows[0] },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/meta-chats/whatsapp:GET]', err.message);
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
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    const d = parsed.data;

    const cRes = await query(
      `SELECT id, external_phone FROM meta_chats WHERE id = $1 AND platform = 'whatsapp' AND (branch_id = $2 OR branch_id IS NULL) LIMIT 1`,
      [d.meta_chat_id, branchId]
    );
    if (!cRes.rows[0]) return NextResponse.json({ ok: false, error: 'WhatsApp chat not found.' }, { status: 404 });

    let dispatched = false;
    let externalId = null;
    let rawPayload = { note: 'Saved locally; configure META_WHATSAPP_TOKEN and META_WHATSAPP_PHONE_ID in .env to dispatch live.' };
    if (META_WHATSAPP_TOKEN && META_WHATSAPP_PHONE_ID && cRes.rows[0].external_phone) {
      try {
        const resp = await fetch(`https://graph.facebook.com/${META_API_VERSION || 'v21.0'}/${META_WHATSAPP_PHONE_ID}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${META_WHATSAPP_TOKEN}` },
          body: JSON.stringify({ messaging_product: 'whatsapp', to: cRes.rows[0].external_phone, text: { body: d.body } }),
        });
        const j = await resp.json().catch(() => ({}));
        dispatched = resp.ok;
        externalId = j?.messages?.[0]?.id || null;
        rawPayload = j;
      } catch (e) {
        rawPayload = { error: e.message };
      }
    }

    const saved = await withTransaction(async (client) => {
      const mRes = await client.query(
        `INSERT INTO meta_chat_messages (meta_chat_id, external_message_id, direction, sender_type, sender_id, message_type, body, raw_payload)
         VALUES ($1,$2,'outbound','manager',$3,'text',$4,$5::jsonb)
         RETURNING id, meta_chat_id, direction, sender_type, message_type, body, media_url, sent_at`,
        [d.meta_chat_id, externalId, auth.manager.id, d.body, JSON.stringify(rawPayload)]
      );
      await client.query(
        `UPDATE meta_chats SET last_message_preview = $2, last_message_at = NOW(), unread_count = 0, assigned_to = $3, assigned_to_type = 'manager', updated_at = NOW() WHERE id = $1`,
        [d.meta_chat_id, d.body.slice(0, 200), auth.manager.id]
      );
      return mRes.rows[0];
    });

    await logManagerActivity({ account: auth.manager, module: 'meta-chats-whatsapp', action: 'reply', entityType: 'meta_chats', entityId: d.meta_chat_id, request });
    return NextResponse.json({ ok: true, data: saved, meta: { dispatched_live: dispatched } }, { status: 201 });
  } catch (err) {
    console.error('[api/manager/meta-chats/whatsapp:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireManagerPermission('meta_chats.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    const d = parsed.data;

    const sets = ['updated_at = NOW()'];
    const vals = [];
    if (d.status !== undefined) { vals.push(d.status); sets.push(`status = $${vals.length}`); }
    if (d.mark_read) sets.push('unread_count = 0');
    vals.push(d.meta_chat_id, branchId);

    const res = await query(
      `UPDATE meta_chats SET ${sets.join(', ')}
       WHERE id = $${vals.length - 1} AND platform = 'whatsapp' AND (branch_id = $${vals.length} OR branch_id IS NULL)
       RETURNING id, status, unread_count`,
      vals
    );
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'WhatsApp chat not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'meta-chats-whatsapp', action: 'update', entityType: 'meta_chats', entityId: d.meta_chat_id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    console.error('[api/manager/meta-chats/whatsapp:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
