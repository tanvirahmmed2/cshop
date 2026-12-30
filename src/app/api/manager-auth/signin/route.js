import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import {
  createManagerSession,
  getManagerPermissions,
  getManagerSession,
  logManagerLogin,
  revokeManagerSession,
  verifyManagerPassword,
} from '@/lib/middlewares/manager';

const signinSchema = z.object({
  identifier: z.string().trim().min(3, 'Email, phone, or username is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function GET() {
  try {
    const account = await getManagerSession();
    if (!account) return NextResponse.json({ ok: false, error: 'Not authenticated.' }, { status: 401 });
    return NextResponse.json({ ok: true, data: account });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[manager-auth/signin:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = signinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const identifier = parsed.data.identifier.trim();
    const normPhone = normalizePhone(identifier) || identifier;
    const res = await query(
      `SELECT * FROM managers
       WHERE deleted_at IS NULL AND (LOWER(email) = $1 OR phone = $2 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $2 OR LOWER(username) = $1)
       LIMIT 1`,
      [identifier.toLowerCase(), normPhone]
    );
    const account = res.rows[0];
    if (!account) {
      await logManagerLogin({ identifier, status: 'failed', failureReason: 'Account not found', request });
      return NextResponse.json({ ok: false, error: 'Invalid credentials.' }, { status: 401 });
    }
    if (!account.is_active || (account.status && account.status !== 'active')) {
      await logManagerLogin({ accountId: account.id, identifier, status: 'blocked', failureReason: 'Account inactive', request });
      return NextResponse.json({ ok: false, error: 'Account is inactive or suspended.' }, { status: 403 });
    }
    if (!account.branch_id) {
      await logManagerLogin({ accountId: account.id, identifier, status: 'blocked', failureReason: 'No branch assigned', request });
      return NextResponse.json({ ok: false, error: 'No branch is assigned to this manager account. Contact admin.' }, { status: 403 });
    }
    if (account.is_locked && account.locked_until && new Date(account.locked_until) > new Date()) {
      await logManagerLogin({ accountId: account.id, identifier, status: 'blocked', failureReason: 'Account locked', request });
      return NextResponse.json({ ok: false, error: 'Account temporarily locked. Try again later.' }, { status: 423 });
    }
    const valid = await verifyManagerPassword(parsed.data.password, account.password);
    if (!valid) {
      const nextAttempts = Number(account.failed_login_attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      await query(
        `UPDATE managers SET failed_login_attempts = $1, is_locked = $2, locked_until = $3 WHERE id = $4`,
        [nextAttempts, shouldLock, shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null, account.id]
      );
      await logManagerLogin({ accountId: account.id, identifier, status: 'failed', failureReason: 'Invalid password', request });
      return NextResponse.json({ ok: false, error: 'Invalid credentials.' }, { status: 401 });
    }
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || null;
    await query(
      `UPDATE managers SET failed_login_attempts = 0, is_locked = FALSE, locked_until = NULL, last_login_at = NOW(), last_login_ip = $1 WHERE id = $2`,
      [ip, account.id]
    );
    const { sessionId, expiresAt } = await createManagerSession(account.id, request);
    await logManagerLogin({ accountId: account.id, identifier, status: 'success', sessionId, request });
    const permissions = await getManagerPermissions(account);
    return NextResponse.json({
      ok: true,
      data: {
        id: account.id,
        full_name: account.full_name,
        email: account.email,
        phone: account.phone,
        username: account.username,
        panel: 'manager',
        branch_id: account.branch_id || null,
        permissions,
        session_expires_at: expiresAt,
      },
    });
  } catch (err) {
    console.error('[manager-auth/signin:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await revokeManagerSession();
    return NextResponse.json({ ok: true, data: { signedOut: true } });
  } catch (err) {
    console.error('[manager-auth/signin:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

