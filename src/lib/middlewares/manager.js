import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { MANAGER_SESSION_COOKIE, SESSION_DAYS } from '@/lib/database/secret';
const COOKIE_NAME = MANAGER_SESSION_COOKIE;
export function hashManagerPassword(password) {
    return bcrypt.hash(password, 12);
}
export function verifyManagerPassword(password, storedHash) {
    if (!password || !storedHash)
        return false;
    return bcrypt.compare(password, storedHash);
}
export function hashManagerToken(raw) {
    return crypto.createHash('sha256').update(String(raw)).digest('hex');
}
export function generateManagerToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
}
export function getManagerRequestMeta(request) {
    const fwd = request?.headers?.get('x-forwarded-for') || '';
    const ip = fwd.split(',')[0].trim() || request?.headers?.get('x-real-ip') || null;
    const userAgent = request?.headers?.get('user-agent') || '';
    return { ip: ip || null, userAgent };
}
export async function createManagerSession(managerId, request, { isTwoFactorVerified = true } = {}) {
    const rawToken = generateManagerToken(48);
    const tokenHash = hashManagerToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    const { ip, userAgent } = getManagerRequestMeta(request);
    const res = await query(`INSERT INTO manager_sessions (manager_id, refresh_token, ip_address, user_agent, is_two_factor_verified, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, expires_at`, [managerId, tokenHash, ip, userAgent, isTwoFactorVerified, expiresAt]);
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
export async function revokeManagerSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (rawToken) {
        await query(`UPDATE manager_sessions SET revoked_at = NOW() WHERE refresh_token = $1 AND revoked_at IS NULL`, [hashManagerToken(rawToken)]).catch(() => { });
    }
    cookieStore.delete(COOKIE_NAME);
}
export async function getManagerPermissions(manager) {
    if (!manager)
        return [];
    const roleRes = await query(`SELECT p.code
     FROM manager_role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`, [manager.role_id]);
    const perms = new Set(roleRes.rows.map((r) => r.code));
    const overrideRes = await query(`SELECT p.code, o.effect
     FROM manager_permissions o
     INNER JOIN permissions p ON p.id = o.permission_id
     WHERE o.manager_id = $1
       AND (o.expires_at IS NULL OR o.expires_at > NOW())`, [manager.id]);
    for (const row of overrideRes.rows) {
        if (row.effect === 'allow')
            perms.add(row.code);
        else if (row.effect === 'deny')
            perms.delete(row.code);
    }
    return Array.from(perms);
}
export async function getManagerAllowedModules(permissions) {
    const res = await query(`SELECT m.id, m.code, m.name, m.slug, m.group_name, m.route_path, m.icon, m.sort_order,
            p.code AS permission_code,
            ARRAY_REMOVE(ARRAY_AGG(mp_p.code), NULL) AS linked_permission_codes
     FROM manager_modules m
     LEFT JOIN permissions p ON p.id = m.permission_id
     LEFT JOIN manager_module_permissions mp ON mp.module_id = m.id
     LEFT JOIN permissions mp_p ON mp_p.id = mp.permission_id
     WHERE m.is_active = TRUE
     GROUP BY m.id, p.code
     ORDER BY m.sort_order ASC, m.name ASC`);
    return res.rows.filter((mod) => {
        const required = new Set(mod.linked_permission_codes || []);
        if (mod.permission_code)
            required.add(mod.permission_code);
        if (required.size === 0)
            return true;
        for (const code of required) {
            if (permissions.includes(code))
                return true;
        }
        return false;
    });
}
export async function getManagerSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (!rawToken)
        return null;
    const res = await query(`SELECT s.id AS session_id, s.expires_at, s.is_two_factor_verified,
            m.id, m.role_id, m.branch_id, m.full_name, m.email, m.phone, m.username,
            m.designation, m.status, m.is_active, m.is_locked,
            r.name AS role_name, r.slug AS role_slug, b.name AS branch_name, b.code AS branch_code
     FROM manager_sessions s
     INNER JOIN managers m ON m.id = s.manager_id
     LEFT JOIN manager_roles r ON r.id = m.role_id
     LEFT JOIN branches b ON b.id = m.branch_id
     WHERE s.refresh_token = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND m.deleted_at IS NULL
       AND m.is_active = TRUE
       AND m.is_locked = FALSE
     LIMIT 1`, [hashManagerToken(rawToken)]);
    const row = res.rows[0];
    if (!row)
        return null;
    query(`UPDATE manager_sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]).catch(() => { });
    const permissions = await getManagerPermissions(row);
    const allowedModules = await getManagerAllowedModules(permissions);
    return { ...row, panel: 'manager', permissions, allowedModules };
}
export async function verifyManagerCredential(permission = null) {
    const manager = await getManagerSession();
    if (!manager) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: 'Unauthorized. Please sign in as manager.' }, { status: 401 }),
        };
    }
    if (permission && !manager.permissions.includes(permission)) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: `Forbidden: missing permission '${permission}'.` }, { status: 403 }),
        };
    }
    return { ok: true, manager };
}
export const requireManager = () => verifyManagerCredential(null);
export const requireManagerPermission = (permission) => verifyManagerCredential(permission);
export async function logManagerLogin({ accountId = null, identifier, status, failureReason = null, sessionId = null, request }) {
    const { ip, userAgent } = getManagerRequestMeta(request);
    await query(`INSERT INTO manager_login_logs (manager_id, identifier, status, failure_reason, session_id, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`, [accountId, String(identifier || '').slice(0, 255), status, failureReason, sessionId, ip, userAgent]).catch((err) => console.error('[logManagerLogin]', err.message));
}
export async function logManagerActivity({ account, branchId = null, module, action, entityType = null, entityId = null, description = null, oldValues = null, newValues = null, request = null, }) {
    const { ip, userAgent } = request ? getManagerRequestMeta(request) : { ip: null, userAgent: null };
    await query(`INSERT INTO manager_activity_logs (manager_id, actor_name, branch_id, module, action, entity_type, entity_id, description, old_values, new_values, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`, [
        account?.id || null,
        account?.full_name || null,
        branchId || account?.branch_id || null,
        module,
        action,
        entityType,
        entityId,
        description,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ip,
        userAgent,
    ]).catch((err) => console.error('[logManagerActivity]', err.message));
}
