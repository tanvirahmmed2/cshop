import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { SESSION_DAYS, STAFF_SESSION_COOKIE } from '@/lib/database/secret';
const COOKIE_NAME = STAFF_SESSION_COOKIE;
export function hashStaffPassword(password) {
    return bcrypt.hash(password, 12);
}
export function verifyStaffPassword(password, storedHash) {
    if (!password || !storedHash)
        return false;
    return bcrypt.compare(password, storedHash);
}
export function hashStaffToken(raw) {
    return crypto.createHash('sha256').update(String(raw)).digest('hex');
}
export function generateStaffToken(bytes = 48) {
    return crypto.randomBytes(bytes).toString('hex');
}
export function getStaffRequestMeta(request) {
    const fwd = request?.headers?.get('x-forwarded-for') || '';
    const ip = fwd.split(',')[0].trim() || request?.headers?.get('x-real-ip') || null;
    const userAgent = request?.headers?.get('user-agent') || '';
    return { ip: ip || null, userAgent };
}
export async function createStaffSession(staffId, request, { isTwoFactorVerified = true } = {}) {
    const rawToken = generateStaffToken(48);
    const tokenHash = hashStaffToken(rawToken);
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
    const { ip, userAgent } = getStaffRequestMeta(request);
    const res = await query(`INSERT INTO staff_sessions (staff_id, refresh_token, ip_address, user_agent, is_two_factor_verified, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, expires_at`, [staffId, tokenHash, ip, userAgent, isTwoFactorVerified, expiresAt]);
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
export async function revokeStaffSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (rawToken) {
        await query(`UPDATE staff_sessions SET revoked_at = NOW() WHERE refresh_token = $1 AND revoked_at IS NULL`, [hashStaffToken(rawToken)]).catch(() => { });
    }
    cookieStore.delete(COOKIE_NAME);
}
export async function getStaffPermissions(staff) {
    if (!staff)
        return [];
    const roleRes = await query(`SELECT p.code
     FROM staff_role_permissions rp
     INNER JOIN permissions p ON p.id = rp.permission_id
     WHERE rp.role_id = $1`, [staff.role_id]);
    const perms = new Set(roleRes.rows.map((r) => r.code));
    const overrideRes = await query(`SELECT p.code, o.effect
     FROM staff_permissions o
     INNER JOIN permissions p ON p.id = o.permission_id
     WHERE o.staff_id = $1
       AND (o.expires_at IS NULL OR o.expires_at > NOW())`, [staff.id]);
    for (const row of overrideRes.rows) {
        if (row.effect === 'allow')
            perms.add(row.code);
        else if (row.effect === 'deny')
            perms.delete(row.code);
    }
    return Array.from(perms);
}
export async function getStaffAllowedModules(permissions) {
    const res = await query(`SELECT m.id, m.code, m.name, m.slug, m.group_name, m.route_path, m.icon, m.sort_order,
            p.code AS permission_code,
            ARRAY_REMOVE(ARRAY_AGG(mp_p.code), NULL) AS linked_permission_codes
     FROM staff_modules m
     LEFT JOIN permissions p ON p.id = m.permission_id
     LEFT JOIN staff_module_permissions mp ON mp.module_id = m.id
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
export async function getStaffSession() {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(COOKIE_NAME)?.value;
    if (!rawToken)
        return null;
    const res = await query(`SELECT s.id AS session_id, s.expires_at, s.is_two_factor_verified,
            st.id, st.role_id, st.branch_id, st.full_name,
            st.email, st.phone, st.username, st.designation, st.status, st.is_active, st.is_locked,
            r.name AS role_name, r.slug AS role_slug, b.name AS branch_name, b.code AS branch_code
     FROM staff_sessions s
     INNER JOIN staff st ON st.id = s.staff_id
     LEFT JOIN staff_roles r ON r.id = st.role_id
     LEFT JOIN branches b ON b.id = st.branch_id
     WHERE s.refresh_token = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()
       AND st.deleted_at IS NULL
       AND st.is_active = TRUE
       AND st.is_locked = FALSE
     LIMIT 1`, [hashStaffToken(rawToken)]);
    const row = res.rows[0];
    if (!row)
        return null;
    query(`UPDATE staff_sessions SET last_activity_at = NOW() WHERE id = $1`, [row.session_id]).catch(() => { });
    const permissions = await getStaffPermissions(row);
    const allowedModules = await getStaffAllowedModules(permissions);
    return { ...row, panel: 'staff', permissions, allowedModules };
}
export async function verifyStaffCredential(permission = null) {
    const staff = await getStaffSession();
    if (!staff) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: 'Unauthorized. Please sign in as staff.' }, { status: 401 }),
        };
    }
    if (permission && !staff.permissions.includes(permission)) {
        return {
            ok: false,
            response: NextResponse.json({ ok: false, error: `Forbidden: missing permission '${permission}'.` }, { status: 403 }),
        };
    }
    return { ok: true, staff };
}
export const requireStaff = () => verifyStaffCredential(null);
export const requireStaffPermission = (permission) => verifyStaffCredential(permission);
export async function logStaffLogin({ accountId = null, identifier, status, failureReason = null, sessionId = null, request }) {
    const { ip, userAgent } = getStaffRequestMeta(request);
    await query(`INSERT INTO staff_login_logs (staff_id, identifier, status, failure_reason, session_id, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`, [accountId, String(identifier || '').slice(0, 255), status, failureReason, sessionId, ip, userAgent]).catch((err) => console.error('[logStaffLogin]', err.message));
}
export async function logStaffActivity({ account, branchId = null, module, action, entityType = null, entityId = null, description = null, oldValues = null, newValues = null, request = null, }) {
    const { ip, userAgent } = request ? getStaffRequestMeta(request) : { ip: null, userAgent: null };
    await query(`INSERT INTO staff_activity_logs (staff_id, actor_name, branch_id, module, action, entity_type, entity_id, description, old_values, new_values, ip_address, user_agent)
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
    ]).catch((err) => console.error('[logStaffActivity]', err.message));
}
