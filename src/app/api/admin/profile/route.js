import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logAdminActivity, requireAdmin } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  designation: z.string().trim().max(120).nullable().optional(),
});

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT a.id, a.role_id, r.name AS role_name, a.full_name, a.email,
              a.phone, a.designation, a.is_super_admin, a.status,
              a.last_login_at, a.created_at
       FROM admins a LEFT JOIN admin_roles r ON r.id = a.role_id
       WHERE a.id = $1 AND a.deleted_at IS NULL LIMIT 1`,
      [auth.admin.id]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] || null });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    if (d.full_name !== undefined) { vals.push(d.full_name); sets.push(`full_name = $${vals.length}`); }
    if (d.phone !== undefined) { vals.push(normalizePhone(d.phone)); sets.push(`phone = $${vals.length}`); }
    if (d.designation !== undefined) { vals.push(d.designation || null); sets.push(`designation = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(auth.admin.id);
    const res = await query(
      `UPDATE admins SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, full_name, email, phone, designation`,
      vals
    );
    await logAdminActivity({ account: auth.admin, module: 'profile', action: 'update', entityType: 'admins', entityId: auth.admin.id, request });
    return NextResponse.json({ ok: true, message: 'Profile updated.', data: res.rows[0] });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
