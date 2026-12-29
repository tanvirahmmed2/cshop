import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { SITE_EMAIL } from '@/lib/database/secret';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  branch_id: z.string().uuid().nullable().optional(),
  to_emails: z.array(z.string().email()).min(1, 'At least one recipient email is required.'),
  subject: z.string().trim().min(1).max(255),
  body_text: z.string().trim().min(1).max(20000),
  body_html: z.string().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('mails.manage');
    if (!auth.ok) return auth.response;
    const direction = (new URL(request.url).searchParams.get('direction') || '').trim();
    const clauses = ['deleted_at IS NULL'];
    const params = [];
    if (direction) { params.push(direction); clauses.push(`direction = $${params.length}`); }
    const res = await query(
      `SELECT id, branch_id, direction, from_email, to_emails, subject, status, is_read, sent_at, created_at
       FROM mails WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/mails:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('mails.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO mails (branch_id, direction, from_email, to_emails, subject, body_text, body_html, status, sent_by, sent_by_type, sent_at)
       VALUES ($1,'outbound',$2,$3::jsonb,$4,$5,$6,'queued',$7,'admin',NOW())
       RETURNING id, direction, from_email, to_emails, subject, status, sent_at, created_at`,
      [d.branch_id || null, auth.admin.email || SITE_EMAIL, JSON.stringify(d.to_emails), d.subject, d.body_text, d.body_html || null, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'mails', action: 'send', entityType: 'mails', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/mails:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
