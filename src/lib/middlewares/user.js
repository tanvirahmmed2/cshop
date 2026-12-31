import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { sendMail } from '@/lib/database/mailer';
import { sendSms } from '@/lib/database/smsSender';
import { SESSION_DAYS, USER_SESSION_COOKIE } from '@/lib/database/secret';
import { normalizePhone } from '@/lib/phone';

const COOKIE_NAME = USER_SESSION_COOKIE;
export const OTP_EXPIRY_MINUTES = 15;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export { normalizePhone };

export function isSafeRedirectPath(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

export function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashUserPassword(password) {
  return bcrypt.hash(password, 12);
}

export function verifyUserPassword(password, storedHash) {
  if (!password || !storedHash) return false;
  return bcrypt.compare(password, storedHash);
}

export function hashUserToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

export function generateUserToken(bytes = 48) {
  return crypto.randomBytes(bytes).toString('hex');
}

export function safeCompareHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

export function getUserRequestMeta(request) {
  const fwd = request?.headers?.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0].trim() || request?.headers?.get('x-real-ip') || null;
  const userAgent = request?.headers?.get('user-agent') || '';
  return { ip: ip || null, userAgent };
}

export function maskPhone(phone) {
  const digits = normalizePhone(phone) || '';
  if (digits.length < 4) return digits;
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export async function createAndSendSmsVerificationCode({
  userId,
  phone,
  fullName,
  request = null,
  respectCooldown = false,
}) {
  const normPhone = normalizePhone(phone);
  if (!normPhone) {
    throw new Error('A valid phone number is required for SMS verification.');
  }

  if (respectCooldown) {
    const recent = await query(
      `SELECT created_at
       FROM user_two_factor_verifications
       WHERE user_id = $1
         AND purpose IN ('phone_verification', 'email_verification')
         AND consumed_at IS NULL
         AND created_at > NOW() - ($2::int * INTERVAL '1 second')
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId, OTP_RESEND_COOLDOWN_SECONDS]
    );
    if (recent.rows[0]) {
      const elapsedSec = Math.floor((Date.now() - new Date(recent.rows[0].created_at).getTime()) / 1000);
      return {
        sent: false,
        cooldown: true,
        channel: 'sms',
        retryAfterSeconds: Math.max(1, OTP_RESEND_COOLDOWN_SECONDS - elapsedSec),
      };
    }
  }

  await query(
    `UPDATE user_two_factor_verifications
     SET consumed_at = NOW()
     WHERE user_id = $1
       AND purpose IN ('phone_verification', 'email_verification')
       AND consumed_at IS NULL`,
    [userId]
  );

  const otp = generateOtpCode();
  const otpHash = hashUserToken(otp);
  const { ip, userAgent } = request ? getUserRequestMeta(request) : { ip: null, userAgent: null };

  await query(
    `INSERT INTO user_two_factor_verifications
       (user_id, purpose, method, code, target, max_attempts, expires_at, ip_address, user_agent)
     VALUES ($1, 'phone_verification', 'sms', $2, $3, 5, NOW() + ($4::int * INTERVAL '1 minute'), $5, $6)`,
    [userId, otpHash, normPhone, OTP_EXPIRY_MINUTES, ip, userAgent]
  );

  const greetingName = fullName || 'Customer';
  const message = `Hi ${greetingName}, your verification code is ${otp}. It expires in ${OTP_EXPIRY_MINUTES} minutes.`;

  const smsRes = await sendSms({
    phone: normPhone,
    message,
    purpose: 'phone_verification',
    clientRef: `verify-${userId.slice(0, 8)}-${Date.now()}`,
  }).catch((err) => {
    console.error('[user-auth:send-otp-sms]', err?.message || err);
    return { sent: false, fallback: true, error: err?.message || 'SMS delivery failed.' };
  });

  if (smsRes?.fallback) {
    console.info('[user-auth:sms-otp-dev-fallback]', {
      phone: normPhone,
      otp,
      reason: smsRes.error || 'ZendSMS not configured',
    });
  }

  return {
    sent: true,
    cooldown: false,
    channel: 'sms',
    configured: !smsRes?.fallback,
    messageId: smsRes?.messageId || smsRes?.providerId || null,
  };
}

export async function createAndSendEmailVerificationCode({
  userId,
  email,
  fullName,
  request = null,
  respectCooldown = false,
}) {
  if (respectCooldown) {
    const recent = await query(
      `SELECT created_at
       FROM user_two_factor_verifications
       WHERE user_id = $1
         AND purpose IN ('email_verification', 'phone_verification')
         AND consumed_at IS NULL
         AND created_at > NOW() - ($2::int * INTERVAL '1 second')
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId, OTP_RESEND_COOLDOWN_SECONDS]
    );
    if (recent.rows[0]) {
      const elapsedSec = Math.floor((Date.now() - new Date(recent.rows[0].created_at).getTime()) / 1000);
      return {
        sent: false,
        cooldown: true,
        channel: 'email',
        retryAfterSeconds: Math.max(1, OTP_RESEND_COOLDOWN_SECONDS - elapsedSec),
      };
    }
  }

  await query(
    `UPDATE user_two_factor_verifications
     SET consumed_at = NOW()
     WHERE user_id = $1
       AND purpose IN ('email_verification', 'phone_verification')
       AND consumed_at IS NULL`,
    [userId]
  );

  const otp = generateOtpCode();
  const otpHash = hashUserToken(otp);
  const { ip, userAgent } = request ? getUserRequestMeta(request) : { ip: null, userAgent: null };

  await query(
    `INSERT INTO user_two_factor_verifications
       (user_id, purpose, method, code, target, max_attempts, expires_at, ip_address, user_agent)
     VALUES ($1, 'email_verification', 'email', $2, $3, 5, NOW() + ($4::int * INTERVAL '1 minute'), $5, $6)`,
    [userId, otpHash, email, OTP_EXPIRY_MINUTES, ip, userAgent]
  );

  const greetingName = fullName || 'there';
  const subject = 'Your verification code';
  const text = `Hi ${greetingName},\n\nYour verification code is: ${otp}\n\nThis code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this, you can safely ignore this email.`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e5e5e5;border-radius:8px;background:#ffffff;color:#000000;">
      <h2 style="margin:0 0 12px;font-size:18px;font-weight:500;">Verify your account</h2>
      <p style="margin:0 0 16px;font-size:14px;color:#555555;">Hi ${greetingName}, enter the code below to verify your email address.</p>
      <div style="margin:0 0 16px;padding:14px 16px;border:1px dashed #F48721;border-radius:6px;background:#fff7ef;text-align:center;font-family:monospace;font-size:26px;letter-spacing:6px;color:#D96E0B;">
        ${otp}
      </div>
      <p style="margin:0;font-size:12px;color:#757575;">This code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not create an account, ignore this email.</p>
    </div>
  `;

  const mailRes = await sendMail({ to: email, subject, text, html }).catch((err) => {
    console.error('[user-auth:send-otp-mail]', err?.message || err);
    return { queued: false, fallback: true, error: err?.message || 'Mail delivery failed.' };
  });

  if (mailRes?.fallback) {
    console.info('[user-auth:otp-dev-fallback]', { email, otp, reason: mailRes.error || 'mailer not configured' });
  }

  return {
    sent: true,
    cooldown: false,
    mailConfigured: !mailRes?.fallback,
    messageId: mailRes?.messageId || null,
  };
}

export async function syncCustomerByPhone(executor, { userId, fullName, phone }) {
  const cleanPhone = normalizePhone(phone);
  if (!userId || !cleanPhone) return null;

  const trimmedName = String(fullName || '').trim();
  const trimmedPhone = String(phone || '').trim();

  const custRes = await executor.query(
    `UPDATE customers
     SET user_id = $1,
         name = COALESCE(NULLIF($2, ''), name),
         phone = $4,
         updated_at = NOW()
     WHERE (
       phone = $4
       OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $4
     )
       AND (user_id IS NULL OR user_id = $1)
     RETURNING id, name, phone, user_id, total_orders`,
    [userId, trimmedName, trimmedPhone, cleanPhone]
  );

  let customer = custRes.rows[0] || null;
  if (!customer) {
    const existingOther = await executor.query(
      `SELECT id
       FROM customers
       WHERE (
         phone = $2
         OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $2
       )
       LIMIT 1`,
      [trimmedPhone, cleanPhone]
    );
    if (existingOther.rows[0]) {
      return null;
    }

    const insertRes = await executor.query(
      `INSERT INTO customers (user_id, name, phone, total_orders)
       VALUES ($1, $2, $3, 0)
       ON CONFLICT (phone) DO NOTHING
       RETURNING id, name, phone, user_id, total_orders`,
      [userId, trimmedName || cleanPhone, cleanPhone]
    );
    customer = insertRes.rows[0] || null;
    return customer;
  }

  await executor.query(
    `UPDATE orders SET user_id = $1, updated_at = NOW() WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE payments SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE order_returns SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE voucher_usages SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE reviews SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE newsletter_subscribers SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE tickets SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );
  await executor.query(
    `UPDATE live_chats SET user_id = $1 WHERE customer_id = $2 AND user_id IS NULL`,
    [userId, customer.id]
  );

  await executor.query(
    `UPDATE users u
     SET total_orders = agg.cnt,
         total_spent = agg.spent,
         updated_at = NOW()
     FROM (
       SELECT COUNT(*)::int AS cnt, COALESCE(SUM(total_amount), 0) AS spent
       FROM orders
       WHERE user_id = $1 AND deleted_at IS NULL
     ) agg
     WHERE u.id = $1`,
    [userId]
  );

  return customer;
}

export async function createUserSession(userId, request, { isTwoFactorVerified = true } = {}) {
  const rawToken = generateUserToken(48);
  const tokenHash = hashUserToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const { ip, userAgent } = getUserRequestMeta(request);
  const res = await query(
    `INSERT INTO user_sessions (user_id, refresh_token, ip_address, user_agent, is_two_factor_verified, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, expires_at`,
    [userId, tokenHash, ip, userAgent, isTwoFactorVerified, expiresAt]
  );
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
  return { sessionId: res.rows[0].id, expiresAt: res.rows[0].expires_at };
}

export async function revokeUserSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (rawToken) {
    await query(
      `UPDATE user_sessions SET revoked_at = NOW() WHERE refresh_token = $1 AND revoked_at IS NULL`,
      [hashUserToken(rawToken)]
    ).catch(() => {});
  }
  cookieStore.delete(COOKIE_NAME);
}

export async function getUserSession() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!rawToken) return null;
  const res = await query(
    `SELECT s.id AS session_id, s.expires_at, s.is_two_factor_verified,
            u.id, u.full_name, u.email, u.phone, u.gender, u.date_of_birth,
            u.loyalty_points, u.total_orders, u.total_spent,
            u.is_verified, u.email_verified_at, u.is_active, u.is_locked
     FROM user_sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.refresh_token = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND u.deleted_at IS NULL
       AND u.is_active = TRUE
       AND u.is_locked = FALSE
     LIMIT 1`,
    [hashUserToken(rawToken)]
  );
  const row = res.rows[0];
  if (!row) return null;
  query(`UPDATE user_sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]).catch(() => {});
  return { ...row, panel: 'user' };
}

export async function verifyUserCredential() {
  const user = await getUserSession();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ ok: false, error: 'Unauthorized. Please sign in.' }, { status: 401 }),
    };
  }
  return { ok: true, user };
}

export const requireUser = () => verifyUserCredential();

export async function logUserLogin({ accountId = null, identifier, status, failureReason = null, sessionId = null, request }) {
  const { ip, userAgent } = getUserRequestMeta(request);
  await query(
    `INSERT INTO user_login_logs (user_id, identifier, status, failure_reason, session_id, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [accountId, String(identifier || '').slice(0, 255), status, failureReason, sessionId, ip, userAgent]
  ).catch((err) => console.error('[logUserLogin]', err.message));
}

export async function logUserActivity({
  account,
  module,
  action,
  entityType = null,
  entityId = null,
  description = null,
  oldValues = null,
  newValues = null,
  request = null,
}) {
  const { ip, userAgent } = request ? getUserRequestMeta(request) : { ip: null, userAgent: null };
  await query(
    `INSERT INTO user_activity_logs (user_id, actor_name, module, action, entity_type, entity_id, description, old_values, new_values, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      account?.id || null,
      account?.full_name || null,
      module,
      action,
      entityType,
      entityId,
      description,
      oldValues ? JSON.stringify(oldValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      ip,
      userAgent,
    ]
  ).catch((err) => console.error('[logUserActivity]', err.message));
}
