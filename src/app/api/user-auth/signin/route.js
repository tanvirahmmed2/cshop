import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import {
  createAndSendEmailVerificationCode,
  createAndSendSmsVerificationCode,
  createUserSession,
  getUserSession,
  isSafeRedirectPath,
  logUserLogin,
  maskPhone,
  normalizePhone,
  revokeUserSession,
  syncCustomerByPhone,
  verifyUserPassword,
} from '@/lib/middlewares/user';

const signinSchema = z.object({
  identifier: z.string().trim().min(3, 'Email or phone is required.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  next: z.string().optional().nullable(),
});

export async function GET() {
  try {
    const account = await getUserSession();
    if (!account) return NextResponse.json({ ok: false, error: 'Not authenticated.' }, { status: 401 });
    return NextResponse.json({ ok: true, data: account });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[user-auth/signin:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = signinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' },
        { status: 422 }
      );
    }

    const identifier = parsed.data.identifier.trim();
    const normalizedPhone = normalizePhone(identifier) || identifier;

    const res = await query(
      `SELECT * FROM users
       WHERE deleted_at IS NULL
         AND (
           LOWER(email) = $1
           OR phone = $2
           OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $3
         )
       LIMIT 1`,
      [identifier.toLowerCase(), identifier, normalizedPhone]
    );
    const account = res.rows[0];
    if (!account) {
      await logUserLogin({ identifier, status: 'failed', failureReason: 'Account not found', request });
      return NextResponse.json({ ok: false, error: 'Invalid credentials.' }, { status: 401 });
    }
    if (!account.is_active || (account.status && account.status !== 'active')) {
      await logUserLogin({ accountId: account.id, identifier, status: 'blocked', failureReason: 'Account inactive', request });
      return NextResponse.json({ ok: false, error: 'Account is inactive or suspended.' }, { status: 403 });
    }
    if (account.is_locked && account.locked_until && new Date(account.locked_until) > new Date()) {
      await logUserLogin({ accountId: account.id, identifier, status: 'blocked', failureReason: 'Account locked', request });
      return NextResponse.json({ ok: false, error: 'Account temporarily locked. Try again later.' }, { status: 423 });
    }

    const valid = await verifyUserPassword(parsed.data.password, account.password);
    if (!valid) {
      const nextAttempts = Number(account.failed_login_attempts || 0) + 1;
      const shouldLock = nextAttempts >= 5;
      await query(
        `UPDATE users SET failed_login_attempts = $1, is_locked = $2, locked_until = $3 WHERE id = $4`,
        [nextAttempts, shouldLock, shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null, account.id]
      );
      await logUserLogin({ accountId: account.id, identifier, status: 'failed', failureReason: 'Invalid password', request });
      return NextResponse.json({ ok: false, error: 'Invalid credentials.' }, { status: 401 });
    }

    if (!account.is_verified) {
      const lastVerRes = await query(
        `SELECT method FROM user_two_factor_verifications
         WHERE user_id = $1 AND purpose IN ('phone_verification', 'email_verification')
         ORDER BY created_at DESC LIMIT 1`,
        [account.id]
      );
      const useSms = lastVerRes.rows[0]?.method === 'sms' && Boolean(account.phone);
      const maskedPhone = useSms ? maskPhone(account.phone) : null;

      if (useSms) {
        await createAndSendSmsVerificationCode({
          userId: account.id,
          phone: account.phone,
          fullName: account.full_name,
          request,
          respectCooldown: true,
        });
      } else if (account.email) {
        await createAndSendEmailVerificationCode({
          userId: account.id,
          email: account.email,
          fullName: account.full_name,
          request,
          respectCooldown: true,
        });
      }

      const safeNext = isSafeRedirectPath(parsed.data.next);
      const verifyParams = new URLSearchParams({ channel: useSms ? 'sms' : 'email' });
      if (account.email) verifyParams.set('email', account.email);
      if (useSms && maskedPhone) verifyParams.set('phone', maskedPhone);
      if (safeNext) verifyParams.set('next', safeNext);

      await logUserLogin({
        accountId: account.id,
        identifier,
        status: 'blocked',
        failureReason: useSms ? 'Phone not verified' : 'Email not verified',
        request,
      });

      return NextResponse.json(
        {
          ok: false,
          requiresVerification: true,
          channel: useSms ? 'sms' : 'email',
          email: account.email || '',
          phone: maskedPhone,
          redirectTo: `/verify?${verifyParams.toString()}`,
          error: useSms
            ? 'Please verify your phone number to continue.'
            : 'Please verify your email address to continue.',
        },
        { status: 403 }
      );
    }

    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || null;
    await query(
      `UPDATE users SET failed_login_attempts = 0, is_locked = FALSE, locked_until = NULL, last_login_at = NOW(), last_login_ip = $1 WHERE id = $2`,
      [ip, account.id]
    );

    if (account.phone) {
      await withTransaction(async (client) => {
        await syncCustomerByPhone(client, {
          userId: account.id,
          fullName: account.full_name,
          phone: account.phone,
        });
      }).catch((err) => {
        console.error('[user-auth/signin:syncCustomer]', err.message);
      });
    }

    const { sessionId, expiresAt } = await createUserSession(account.id, request);
    await logUserLogin({ accountId: account.id, identifier, status: 'success', sessionId, request });

    const safeNext = isSafeRedirectPath(parsed.data.next);
    return NextResponse.json({
      ok: true,
      redirectTo: safeNext || `/user/${account.id}`,
      data: {
        id: account.id,
        full_name: account.full_name,
        email: account.email,
        phone: account.phone,
        is_verified: true,
        panel: 'user',
        session_expires_at: expiresAt,
      },
    });
  } catch (err) {
    console.error('[user-auth/signin:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await revokeUserSession();
    return NextResponse.json({ ok: true, data: { signedOut: true } });
  } catch (err) {
    console.error('[user-auth/signin:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
