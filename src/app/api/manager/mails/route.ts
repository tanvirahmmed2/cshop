import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { SITE_EMAIL } from '@/lib/database/secret';
import { requireManager } from '@/lib/middlewares/manager';

const sendSchema = z.object({
  to_emails: z.array(z.string().email()).min(1),
  subject: z.string().trim().min(1).max(255),
  body_text: z.string().trim().min(1).max(20000),
});

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    const res = await query(
      `SELECT id, direction, from_email, to_emails, subject, status, is_read, sent_at, created_at
       FROM mails WHERE deleted_at IS NULL AND (branch_id = $1 OR (sent_by = $2 AND sent_by_type = 'manager'))
       ORDER BY created_at DESC LIMIT 100`,
      [branchId || null, auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    if (!auth.manager.branch_id) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const body = await request.json().catch(() => null);
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO mails (branch_id, direction, from_email, to_emails, subject, body_text, status, sent_by, sent_by_type, sent_at)
       VALUES ($1,'outbound',$2,$3::jsonb,$4,$5,'queued',$6,'manager',NOW()) RETURNING id, direction, from_email, to_emails, subject, status, created_at`,
      [auth.manager.branch_id, auth.manager.email || SITE_EMAIL, JSON.stringify(d.to_emails), d.subject, d.body_text, auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
