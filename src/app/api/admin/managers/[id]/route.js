import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { hashAdminPassword, logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  branch_id: z.string().uuid().optional(),
  role_id: z.string().uuid().optional(),
  full_name: z.string().trim().min(2).max(150).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  designation: z.string().trim().max(100).nullable().optional(),
  salary: z.coerce.number().min(0).optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'terminated']).optional(),
  is_active: z.boolean().optional(),
  is_locked: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const [res, branchesRes, rolesRes] = await Promise.all([
      query(
        `SELECT m.id, m.branch_id, b.name AS branch_name, m.role_id, r.name AS role_name,
                m.full_name, m.email, m.phone, m.username, m.designation, m.national_id,
                m.address, m.salary, m.joining_date, m.status, m.is_active, m.is_locked,
                m.last_login_at, m.created_at, m.updated_at
         FROM managers m
         LEFT JOIN branches b ON b.id = m.branch_id
         LEFT JOIN manager_roles r ON r.id = m.role_id
         WHERE m.id = $1 AND m.deleted_at IS NULL LIMIT 1`,
        [id]
      ),
      query(`SELECT id, name FROM branches WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name FROM manager_roles WHERE deleted_at IS NULL ORDER BY name ASC`),
    ]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Manager not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0], meta: { branches: branchesRes.rows, roles: rolesRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/managers/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(d)) {
      if (v === undefined) continue;
      if (k === 'password') {
        const hash = await hashAdminPassword(v);
        vals.push(hash);
        sets.push(`password = $${vals.length}`, `password_changed_at = NOW()`);
      } else if (k === 'phone') {
        vals.push(normalizePhone(v));
        sets.push(`phone = $${vals.length}`);
      } else {
        vals.push(v);
        sets.push(`${k} = $${vals.length}`);
      }
    }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);
    const res = await query(
      `UPDATE managers SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, branch_id, role_id, full_name, email, phone, designation, salary, status, is_active, is_locked, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Manager not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, branchId: res.rows[0].branch_id, module: 'managers', action: 'update', entityType: 'managers', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate email or phone.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE managers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    await logAdminActivity({ account: auth.admin, module: 'managers', action: 'delete', entityType: 'managers', entityId: id });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
