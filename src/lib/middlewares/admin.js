import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { ADMIN_SESSION_COOKIE, SESSION_DAYS } from '@/lib/database/secret';
const COOKIE_NAME = ADMIN_SESSION_COOKIE;
export function hashAdminPassword(password) {
    return bcrypt.hash(password, 12);
}
export function verifyAdminPassword(password, storedHash) {
    if (!password || !storedHash)
        return false;
    return bcrypt.compare(password, storedHash);
}
export function hashAdminToken(raw) {
    return crypto.createHash('sha256').update(String(raw)).digest('hex');
}
export function generateAdminToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
}
export function getAdminRequestMeta(request) {
    const fwd = request?.headers?.get('x-forwarded-for') || '';
    const ip = fwd.split(',')[0].trim() || request?.headers?.get('x-real-ip') || null;
    const userAgent = request?.headers?.get('user-agent') || '';
    return { ip: ip || null, userAgent };
}
export async function createAdminSession(adminId, request, { isTwoFactorVerified = true } = {}) {
    const rawToken = generateAdminToken(48);
    const tokenHash = hashAdminToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    const { ip, userAgent } = getAdminRequestMeta(request);
    const res = await query(`INSERT INTO admin_sessions (admin_id, refresh_token, ip_address, user_agent, is_two_factor_verified, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, expires_at`, [adminId, tokenHash, ip, userAgent, isTwoFactorVerified, expiresAt]);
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
export async function revokeAdminSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (rawToken) {
        await query(`UPDATE admin_sessions SET revoked_at = NOW() WHERE refresh_token = $1 AND revoked_at IS NULL`, [hashAdminToken(rawToken)]).catch(() => { });
    }
    cookieStore.delete(COOKIE_NAME);
}
export async function getAdminPermissions(admin) {
    if (!admin)
        return [];
    if (admin.is_super_admin)
        return ['*'];
    const roleRes = await query(`SELECT p.code
     FROM admin_role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`, [admin.role_id]);
    const perms = new Set(roleRes.rows.map((r) => r.code));
    const overrideRes = await query(`SELECT p.code, o.effect
     FROM admin_permissions o
     INNER JOIN permissions p ON p.id = o.permission_id
     WHERE o.admin_id = $1
       AND (o.expires_at IS NULL OR o.expires_at > NOW())`, [admin.id]);
    for (const row of overrideRes.rows) {
        if (row.effect === 'allow')
            perms.add(row.code);
        else if (row.effect === 'deny')
            perms.delete(row.code);
    }
    return Array.from(perms);
}
export async function getAdminAllowedModules(admin, permissions) {
    const res = await query(`SELECT m.id, m.code, m.name, m.slug, m.group_name, m.route_path, m.icon, m.sort_order,
            p.code AS permission_code,
            ARRAY_REMOVE(ARRAY_AGG(mp_p.code), NULL) AS linked_permission_codes
     FROM admin_modules m
     LEFT JOIN permissions p ON p.id = m.permission_id
     LEFT JOIN admin_module_permissions mp ON mp.module_id = m.id
     LEFT JOIN permissions mp_p ON mp_p.id = mp.permission_id
     WHERE m.is_active = TRUE
     GROUP BY m.id, p.code
     ORDER BY m.sort_order ASC, m.name ASC`);
    if (admin?.is_super_admin || permissions.includes('*'))
        return res.rows;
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
export async function getAdminSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (!rawToken)
        return null;
    const res = await query(`SELECT s.id AS session_id, s.expires_at, s.is_two_factor_verified,
            a.id, a.role_id, a.full_name, a.email, a.phone,
            a.designation, a.is_super_admin, a.status, a.is_active, a.is_locked,
            r.name AS role_name, r.slug AS role_slug
     FROM admin_sessions s
     INNER JOIN admins a ON a.id = s.admin_id
     LEFT JOIN admin_roles r ON r.id = a.role_id
     WHERE s.refresh_token = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND a.deleted_at IS NULL
       AND a.is_active = TRUE
       AND a.is_locked = FALSE
     LIMIT 1`, [hashAdminToken(rawToken)]);
    const row = res.rows[0];
    if (!row)
        return null;
    query(`UPDATE admin_sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]).catch(() => { });
    const permissions = await getAdminPermissions(row);
    const allowedModules = await getAdminAllowedModules(row, permissions);
    return { ...row, panel: 'admin', permissions, allowedModules };
}
export async function verifyAdminCredential(permission = null) {
    const admin = await getAdminSession();
    if (!admin) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: 'Unauthorized. Please sign in as admin.' }, { status: 401 }),
        };
    }
    if (permission && !admin.permissions.includes('*') && !admin.permissions.includes(permission)) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: `Forbidden: missing permission '${permission}'.` }, { status: 403 }),
        };
    }
    return { ok: true, admin };
}
export const requireAdmin = () => verifyAdminCredential(null);
export const requireAdminPermission = (permission) => verifyAdminCredential(permission);
export async function logAdminLogin({ accountId = null, identifier, status, failureReason = null, sessionId = null, request }) {
    const { ip, userAgent } = getAdminRequestMeta(request);
    await query(`INSERT INTO admin_login_logs (admin_id, identifier, status, failure_reason, session_id, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`, [accountId, String(identifier || '').slice(0, 255), status, failureReason, sessionId, ip, userAgent]).catch((err) => console.error('[logAdminLogin]', err.message));
}
export async function logAdminActivity({ account, branchId = null, module, action, entityType = null, entityId = null, description = null, oldValues = null, newValues = null, request = null, }) {
    const { ip, userAgent } = request ? getAdminRequestMeta(request) : { ip: null, userAgent: null };
    await query(`INSERT INTO admin_activity_logs (admin_id, actor_name, branch_id, module, action, entity_type, entity_id, description, old_values, new_values, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`, [
        account?.id || null,
        account?.full_name || null,
        branchId || null,
        module,
        action,
        entityType,
        entityId,
        description,
        oldValues ? JSON.stringify(oldValues) : null,
        newValues ? JSON.stringify(newValues) : null,
        ip,
        userAgent,
    ]).catch((err) => console.error('[logAdminActivity]', err.message));
}
