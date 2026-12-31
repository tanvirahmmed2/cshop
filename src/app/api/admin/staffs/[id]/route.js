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
  shift: z.string().trim().max(50).nullable().optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'terminated']).optional(),
  is_active: z.boolean().optional(),
  is_locked: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const [res, branchesRes, rolesRes] = await Promise.all([
      query(
        `SELECT s.id, s.branch_id, b.name AS branch_name, s.role_id, r.name AS role_name,
                s.full_name, s.email, s.phone, s.username, s.designation, s.national_id,
                s.address, s.salary, s.joining_date, s.shift, s.status, s.is_active, s.is_locked,
                s.last_login_at, s.created_at, s.updated_at
         FROM staff s
         LEFT JOIN branches b ON b.id = s.branch_id
         LEFT JOIN staff_roles r ON r.id = s.role_id
         WHERE s.id = $1 AND s.deleted_at IS NULL LIMIT 1`,
        [id]
      ),
      query(`SELECT id, name FROM branches WHERE deleted_at IS NULL ORDER BY name ASC`),
      query(`SELECT id, name FROM staff_roles WHERE deleted_at IS NULL ORDER BY name ASC`),
    ]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Staff member not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0], meta: { branches: branchesRes.rows, roles: rolesRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/staffs/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('staff.manage');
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
      `UPDATE staff SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, branch_id, role_id, full_name, email, phone, designation, salary, shift, status, is_active, is_locked, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Staff member not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, branchId: res.rows[0].branch_id, module: 'staffs', action: 'update', entityType: 'staff', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate email or phone.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE staff SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    await logAdminActivity({ account: auth.admin, module: 'staffs', action: 'delete', entityType: 'staff', entityId: id });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
