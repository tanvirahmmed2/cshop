import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { sendMail } from '@/lib/database/mailer';
import { generateAdminToken, hashAdminPassword, hashAdminToken } from '@/lib/middlewares/admin';

const reqSchema = z.object({ email: z.string().trim().email('Valid email required') });
const resetSchema = z.object({
  token: z.string().min(16, 'Invalid token'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const email = parsed.data.email.toLowerCase();
    const res = await query(`SELECT id, full_name, email FROM admins WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`, [email]);
    const account = res.rows[0];
    if (account) {
      const raw = generateAdminToken(32);
      const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
      await query(
        `INSERT INTO auth_tokens (account_type, account_id, token_hash, token_type, expires_at, request_ip)
         VALUES ('admin', $1, $2, 'password_reset', NOW() + INTERVAL '1 hour', $3)`,
        [account.id, hashAdminToken(raw), ip]
      ).catch(() => {});
      const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
      await sendMail({
        to: account.email,
        subject: 'Password Reset — Monihari',
        text: `Hello ${account.full_name}, reset your password: ${base}/admin-auth/recovery?token=${raw}`,
      }).catch(() => {});
    }
    return NextResponse.json({ ok: true, data: { message: 'If an account exists for that email, a reset link has been sent.' } });
  } catch (err) {
    console.error('[admin-auth/recovery:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const tokRes = await query(
      `SELECT id, account_id FROM auth_tokens
       WHERE account_type = 'admin' AND token_hash = $1 AND token_type = 'password_reset'
         AND used_at IS NULL AND expires_at > NOW() LIMIT 1`,
      [hashAdminToken(parsed.data.token)]
    );
    const tok = tokRes.rows[0];
    if (!tok) return NextResponse.json({ ok: false, error: 'Invalid or expired reset token.' }, { status: 400 });
    const hash = await hashAdminPassword(parsed.data.newPassword);
    await query(`UPDATE admins SET password = $1, password_changed_at = NOW(), failed_login_attempts = 0, is_locked = FALSE, locked_until = NULL WHERE id = $2`, [hash, tok.account_id]);
    await query(`UPDATE auth_tokens SET used_at = NOW() WHERE id = $1`, [tok.id]);
    await query(`UPDATE admin_sessions SET revoked_at = NOW() WHERE admin_id = $1 AND revoked_at IS NULL`, [tok.account_id]);
    return NextResponse.json({ ok: true, data: { message: 'Password updated successfully.' } });
  } catch (err) {
    console.error('[admin-auth/recovery:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

