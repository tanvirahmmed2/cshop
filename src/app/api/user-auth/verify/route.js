import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import {
  createAndSendEmailVerificationCode,
  createAndSendSmsVerificationCode,
  createUserSession,
  hashUserToken,
  isSafeRedirectPath,
  logUserLogin,
  maskPhone,
  safeCompareHex,
  syncCustomerByPhone,
} from '@/lib/middlewares/user';

const verifySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
  next: z.string().optional().nullable(),
});

const resendSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
});

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' },
        { status: 422 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const code = parsed.data.code;

    const userRes = await query(
      `SELECT id, full_name, email, phone, is_verified, is_active, is_locked
       FROM users
       WHERE LOWER(email) = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json({ ok: false, error: 'No account found for this email.' }, { status: 404 });
    }
    if (!user.is_active || user.is_locked) {
      return NextResponse.json({ ok: false, error: 'Account is inactive or locked.' }, { status: 403 });
    }
    if (user.is_verified) {
      return NextResponse.json(
        {
          ok: true,
          alreadyVerified: true,
          redirectTo: '/user-auth/signin',
          message: 'Your account is already verified. Please sign in.',
        },
        { status: 200 }
      );
    }

    const verRes = await query(
      `SELECT id, purpose, method, target, code, attempts, max_attempts, expires_at
       FROM user_two_factor_verifications
       WHERE user_id = $1
         AND purpose IN ('email_verification', 'phone_verification')
         AND method IN ('email', 'sms')
         AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [user.id]
    );
    const record = verRes.rows[0];
    if (!record) {
      return NextResponse.json(
        { ok: false, error: 'No active verification code found. Please request a new code.' },
        { status: 400 }
      );
    }
    if (new Date(record.expires_at) <= new Date()) {
      await query(`UPDATE user_two_factor_verifications SET consumed_at = NOW() WHERE id = $1`, [record.id]);
      return NextResponse.json(
        { ok: false, error: 'Verification code has expired. Please request a new code.' },
        { status: 400 }
      );
    }
    if (Number(record.attempts) >= Number(record.max_attempts)) {
      return NextResponse.json(
        { ok: false, error: 'Too many invalid attempts. Please request a new code.' },
        { status: 429 }
      );
    }

    const inputHash = hashUserToken(code);
    if (!safeCompareHex(inputHash, String(record.code || ''))) {
      const nextAttempts = Number(record.attempts) + 1;
      await query(
        `UPDATE user_two_factor_verifications SET attempts = $1 WHERE id = $2`,
        [nextAttempts, record.id]
      );
      const remaining = Math.max(0, Number(record.max_attempts) - nextAttempts);
      return NextResponse.json(
        {
          ok: false,
          error:
            remaining > 0
              ? `Invalid code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`
              : 'Too many invalid attempts. Please request a new code.',
        },
        { status: 400 }
      );
    }

    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || request.headers.get('x-real-ip') || null;
    const verifiedUser = await withTransaction(async (client) => {
      await client.query(
        `UPDATE user_two_factor_verifications
         SET verified_at = NOW(), consumed_at = NOW()
         WHERE id = $1`,
        [record.id]
      );
      const verifiedCol = record.method === 'sms' ? 'phone_verified_at' : 'email_verified_at';
      const uRes = await client.query(
        `UPDATE users
         SET is_verified = TRUE,
             ${verifiedCol} = COALESCE(${verifiedCol}, NOW()),
             is_active = TRUE,
             last_login_at = NOW(),
             last_login_ip = $2,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, full_name, email, phone, is_verified`,
        [user.id, ip]
      );
      const u = uRes.rows[0];
      if (u?.phone) {
        await syncCustomerByPhone(client, {
          userId: u.id,
          fullName: u.full_name,
          phone: u.phone,
        });
      }
      return u;
    });

    const { sessionId } = await createUserSession(verifiedUser.id, request, { isTwoFactorVerified: true });
    await logUserLogin({
      accountId: verifiedUser.id,
      identifier: verifiedUser.email,
      status: 'success',
      sessionId,
      request,
    });

    const safeNext = isSafeRedirectPath(parsed.data.next);
    return NextResponse.json({
      ok: true,
      message: 'Account verified successfully.',
      redirectTo: safeNext || `/user/${verifiedUser.id}`,
      data: { ...verifiedUser, panel: 'user' },
    });
  } catch (err) {
    console.error('[user-auth/verify:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' },
        { status: 422 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const userRes = await query(
      `SELECT id, full_name, email, phone, is_verified
       FROM users
       WHERE LOWER(email) = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    const user = userRes.rows[0];
    if (!user) {
      return NextResponse.json(
        { ok: false, error: 'No account found for this email.' },
        { status: 404 }
      );
    }
    if (user.is_verified) {
      return NextResponse.json(
        {
          ok: true,
          alreadyVerified: true,
          redirectTo: '/user-auth/signin',
          message: 'Your account is already verified. Please sign in.',
        },
        { status: 200 }
      );
    }

    // Preserve the same verification channel (SMS if phone verification was initiated, otherwise email)
    const lastVerRes = await query(
      `SELECT method FROM user_two_factor_verifications
       WHERE user_id = $1 AND purpose IN ('phone_verification', 'email_verification')
       ORDER BY created_at DESC LIMIT 1`,
      [user.id]
    );
    const useSms = lastVerRes.rows[0]?.method === 'sms' && Boolean(user.phone);
    const otpStatus = useSms
      ? await createAndSendSmsVerificationCode({
          userId: user.id,
          phone: user.phone,
          fullName: user.full_name,
          request,
          respectCooldown: true,
        })
      : await createAndSendEmailVerificationCode({
          userId: user.id,
          email: user.email,
          fullName: user.full_name,
          request,
          respectCooldown: true,
        });

    if (otpStatus.cooldown) {
      return NextResponse.json(
        {
          ok: false,
          channel: useSms ? 'sms' : 'email',
          retryAfterSeconds: otpStatus.retryAfterSeconds,
          error: `Please wait ${otpStatus.retryAfterSeconds}s before requesting another code.`,
        },
        { status: 429 }
      );
    }

    const maskedPhone = useSms ? maskPhone(user.phone) : null;
    return NextResponse.json({
      ok: true,
      channel: useSms ? 'sms' : 'email',
      phone: maskedPhone,
      mailConfigured: !useSms ? Boolean(otpStatus.mailConfigured) : undefined,
      smsConfigured: useSms ? Boolean(otpStatus.configured) : undefined,
      message: useSms
        ? `A new verification code has been sent via SMS to ${maskedPhone}.`
        : 'A new verification code has been sent to your email.',
    });
  } catch (err) {
    console.error('[user-auth/verify:PUT]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
