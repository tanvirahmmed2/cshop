import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { sendMail } from '@/lib/database/mailer';
import { getManagerRequestMeta, getManagerSession, hashManagerPassword, hashManagerToken } from '@/lib/middlewares/manager';

const OTP_EXPIRY_MINUTES = 15;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;

const reqSchema = z.object({
  email: z.string().trim().email('Valid email required'),
});

const resetSchema = z.object({
  email: z.string().trim().email('Valid email required'),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function safeCompareHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function POST(request) {
  try {
    const active = await getManagerSession();
    if (active) {
      return NextResponse.json({ ok: false, error: 'You are already signed in.' }, { status: 403 });
    }
    const body = await request.json().catch(() => null);
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    }

    const email = parsed.data.email.toLowerCase();
    const res = await query(
      `SELECT id, full_name, email
       FROM managers
       WHERE LOWER(email) = $1 AND deleted_at IS NULL
       LIMIT 1`,
      [email]
    );
    const account = res.rows[0];

    if (account) {
      const recent = await query(
        `SELECT created_at
         FROM manager_two_factor_verifications
         WHERE manager_id = $1
           AND purpose = 'password_reset'
           AND consumed_at IS NULL
           AND created_at > NOW() - ($2::int * INTERVAL '1 second')
         ORDER BY created_at DESC
         LIMIT 1`,
        [account.id, OTP_RESEND_COOLDOWN_SECONDS]
      );

      if (!recent.rows[0]) {
        await query(
          `UPDATE manager_two_factor_verifications
           SET consumed_at = NOW()
           WHERE manager_id = $1
             AND purpose = 'password_reset'
             AND consumed_at IS NULL`,
          [account.id]
        );

        const otp = generateOtpCode();
        const otpHash = hashManagerToken(otp);
        const { ip, userAgent } = getManagerRequestMeta(request);

        await query(
          `INSERT INTO manager_two_factor_verifications
             (manager_id, purpose, method, code, target, max_attempts, expires_at, ip_address, user_agent)
           VALUES ($1, 'password_reset', 'email', $2, $3, $4, NOW() + ($5::int * INTERVAL '1 minute'), $6, $7)`,
          [account.id, otpHash, account.email, OTP_MAX_ATTEMPTS, OTP_EXPIRY_MINUTES, ip, userAgent]
        );

        const greetingName = escapeHtml(account.full_name || 'Manager');
        const subject = 'Password Reset OTP';
        const text = `Hi ${account.full_name || 'Manager'},\n\nYour password reset OTP code is: ${otp}\n\nThis code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request a password reset, please ignore this email.`;
        const html = `
          <div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e5e5e5;border-radius:8px;background:#ffffff;color:#000000;">
            <h2 style="margin:0 0 12px;font-size:18px;font-weight:500;">Password reset code</h2>
            <p style="margin:0 0 16px;font-size:14px;color:#555555;">Hi ${greetingName}, use the 6-digit OTP code below to reset your manager password.</p>
            <div style="margin:0 0 16px;padding:14px 16px;border:1px dashed #F48721;border-radius:6px;background:#fff7ef;text-align:center;font-family:monospace;font-size:26px;letter-spacing:6px;color:#D96E0B;">
              ${otp}
            </div>
            <p style="margin:0;font-size:12px;color:#757575;">This code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can safely ignore this email.</p>
          </div>
        `;

        const mailRes = await sendMail({
          to: account.email,
          subject,
          text,
          html,
        }).catch((err) => {
          console.error('[manager-auth/recovery:send-otp]', err?.message || err);
          return { queued: false, fallback: true, error: err?.message || 'Mail delivery failed.' };
        });

        if (mailRes?.fallback) {
          console.info('[manager-auth/recovery:otp-dev-fallback]', {
            email: account.email,
            otp,
            reason: mailRes.error || 'mailer not configured',
          });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      data: {
        message: 'If an account exists for that email, a 6-digit OTP code has been sent.',
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        cooldownSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      },
    });
  } catch (err) {
    console.error('[manager-auth/recovery:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const active = await getManagerSession();
    if (active) {
      return NextResponse.json({ ok: false, error: 'You are already signed in.' }, { status: 403 });
    }
    const body = await request.json().catch(() => null);
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    }

    const email = parsed.data.email.toLowerCase();
    const accRes = await query(
      `SELECT id FROM managers WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      [email]
    );
    const account = accRes.rows[0];
    if (!account) {
      return NextResponse.json({ ok: false, error: 'Invalid or expired OTP code.' }, { status: 400 });
    }

    const recRes = await query(
      `SELECT id, code, attempts, max_attempts, expires_at
       FROM manager_two_factor_verifications
       WHERE manager_id = $1
         AND purpose = 'password_reset'
         AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1`,
      [account.id]
    );
    const record = recRes.rows[0];
    if (!record) {
      return NextResponse.json({ ok: false, error: 'Invalid or expired OTP code.' }, { status: 400 });
    }

    if (new Date(record.expires_at).getTime() <= Date.now()) {
      await query(`UPDATE manager_two_factor_verifications SET consumed_at = NOW() WHERE id = $1`, [record.id]);
      return NextResponse.json({ ok: false, error: 'OTP code has expired. Please request a new one.' }, { status: 400 });
    }

    if (record.attempts >= record.max_attempts) {
      await query(`UPDATE manager_two_factor_verifications SET consumed_at = NOW() WHERE id = $1`, [record.id]);
      return NextResponse.json({ ok: false, error: 'Too many invalid attempts. Please request a new OTP code.' }, { status: 429 });
    }

    const expectedHash = hashManagerToken(parsed.data.code);
    if (!safeCompareHex(expectedHash, record.code)) {
      const nextAttempts = record.attempts + 1;
      await query(
        `UPDATE manager_two_factor_verifications
         SET attempts = $1,
             consumed_at = CASE WHEN $1 >= max_attempts THEN NOW() ELSE consumed_at END
         WHERE id = $2`,
        [nextAttempts, record.id]
      );
      const remaining = Math.max(0, record.max_attempts - nextAttempts);
      return NextResponse.json(
        {
          ok: false,
          error:
            remaining > 0
              ? `Invalid OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
              : 'Too many invalid attempts. Please request a new OTP code.',
        },
        { status: remaining > 0 ? 400 : 429 }
      );
    }

    const hash = await hashManagerPassword(parsed.data.newPassword);
    await query(
      `UPDATE managers
       SET password = $1, password_changed_at = NOW(), failed_login_attempts = 0, is_locked = FALSE, locked_until = NULL
       WHERE id = $2`,
      [hash, account.id]
    );
    await query(
      `UPDATE manager_two_factor_verifications SET verified_at = NOW(), consumed_at = NOW() WHERE id = $1`,
      [record.id]
    );
    await query(
      `UPDATE manager_sessions SET revoked_at = NOW() WHERE manager_id = $1 AND revoked_at IS NULL`,
      [account.id]
    );

    return NextResponse.json({ ok: true, data: { message: 'Password updated successfully.' } });
  } catch (err) {
    console.error('[manager-auth/recovery:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
