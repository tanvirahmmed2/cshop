import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { SESSION_DAYS, USER_SESSION_COOKIE } from '@/lib/database/secret';

const COOKIE_NAME = USER_SESSION_COOKIE;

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

export function getUserRequestMeta(request) {
  const fwd = request?.headers?.get('x-forwarded-for') || '';
  const ip = fwd.split(',')[0].trim() || request?.headers?.get('x-real-ip') || null;
  const userAgent = request?.headers?.get('user-agent') || '';
  return { ip: ip || null, userAgent };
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

export async function getUserSession(): Promise<Record<string, any> | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const res = await query(
    `SELECT s.id AS session_id, s.expires_at, s.is_two_factor_verified,
            u.id, u.full_name, u.email, u.phone, u.username, u.gender, u.date_of_birth,
            u.loyalty_points, u.total_orders, u.total_spent, u.is_active, u.is_locked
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

export async function verifyUserCredential(): Promise<{ ok: boolean; user?: Record<string, any>; response?: NextResponse }> {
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
