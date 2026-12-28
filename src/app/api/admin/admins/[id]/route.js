import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { hashAdminPassword, logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  full_name: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().max(255).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  username: z.string().trim().max(100).nullable().optional(),
  password: z.string().min(6).optional().or(z.literal('')),
  designation: z.string().trim().max(120).nullable().optional(),
  employee_code: z.string().trim().max(40).nullable().optional(),
  role_id: z.string().uuid().optional(),
  is_super_admin: z.boolean().optional(),
  status: z.enum(['active', 'inactive', 'suspended', 'terminated']).optional(),
  is_active: z.boolean().optional(),
  permission_ids: z.array(z.string().uuid()).optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;

    const [adminRes, overrideRes, rolesRes, permsRes] = await Promise.all([
      query(
        `SELECT a.id, a.role_id, r.name AS role_name, a.employee_code, a.full_name, a.email,
                a.phone, a.username, a.designation, a.is_super_admin, a.status, a.is_active,
                a.last_login_at, a.created_at
         FROM admins a
         LEFT JOIN admin_roles r ON r.id = a.role_id
         WHERE a.id = $1 AND a.deleted_at IS NULL
         LIMIT 1`,
        [id]
      ),
      query(`SELECT permission_id, effect FROM admin_permissions WHERE admin_id = $1`, [id]),
      query(`SELECT id, name, slug, description FROM admin_roles ORDER BY is_system DESC, name ASC`),
      query(`SELECT id, module, action, code, name FROM permissions ORDER BY module ASC, code ASC`),
    ]);

    if (!adminRes.rows[0]) return NextResponse.json({ ok: false, error: 'Admin not found.' }, { status: 404 });
    return NextResponse.json({
      ok: true,
      data: {
        ...adminRes.rows[0],
        permission_ids: overrideRes.rows.filter((r) => r.effect === 'allow').map((r) => r.permission_id),
      },
      meta: { roles: rolesRes.rows, permissions: permsRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid admin ID.' }, { status: 400 });
    console.error('[api/admin/admins/[id]:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const sets = [];
    const vals = [];

    if (d.full_name !== undefined) { vals.push(d.full_name); sets.push(`full_name = $${vals.length}`); }
    if (d.email !== undefined) { vals.push(d.email.toLowerCase()); sets.push(`email = $${vals.length}`); }
    if (d.phone !== undefined) { vals.push(d.phone || null); sets.push(`phone = $${vals.length}`); }
    if (d.username !== undefined) { vals.push(d.username || null); sets.push(`username = $${vals.length}`); }
    if (d.designation !== undefined) { vals.push(d.designation || null); sets.push(`designation = $${vals.length}`); }
    if (d.employee_code !== undefined) { vals.push(d.employee_code || null); sets.push(`employee_code = $${vals.length}`); }
    if (d.role_id !== undefined) { vals.push(d.role_id); sets.push(`role_id = $${vals.length}`); }
    if (d.is_super_admin !== undefined) { vals.push(d.is_super_admin); sets.push(`is_super_admin = $${vals.length}`); }
    if (d.status !== undefined) { vals.push(d.status); sets.push(`status = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (d.password && d.password.length >= 6) {
      const hash = await hashAdminPassword(d.password);
      vals.push(hash);
      sets.push(`password = $${vals.length}`);
      sets.push('password_changed_at = NOW()');
    }

    const updated = await withTransaction(async (client) => {
      let row = null;
      if (sets.length > 0) {
        sets.push('updated_at = NOW()');
        vals.push(id);
        const res = await client.query(
          `UPDATE admins SET ${sets.join(', ')}
           WHERE id = $${vals.length} AND deleted_at IS NULL
           RETURNING id, role_id, employee_code, full_name, email, phone, username, designation, is_super_admin, status, is_active`,
          vals
        );
        row = res.rows[0] || null;
      } else {
        const res = await client.query(
          `SELECT id, role_id, employee_code, full_name, email, phone, username, designation, is_super_admin, status, is_active
           FROM admins WHERE id = $1 AND deleted_at IS NULL`,
          [id]
        );
        row = res.rows[0] || null;
      }
      if (!row) return null;

      if (d.permission_ids !== undefined) {
        await client.query(`DELETE FROM admin_permissions WHERE admin_id = $1`, [id]);
        for (const pid of d.permission_ids) {
          await client.query(
            `INSERT INTO admin_permissions (admin_id, permission_id, effect, granted_by)
             VALUES ($1, $2, 'allow', $3)
             ON CONFLICT (admin_id, permission_id) DO UPDATE SET effect = 'allow'`,
            [id, pid, auth.admin.id]
          );
        }
      }
      return row;
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Admin not found.' }, { status: 404 });

    await logAdminActivity({
      account: auth.admin,
      module: 'admins',
      action: 'update',
      entityType: 'admins',
      entityId: updated.id,
      description: `Updated admin ${updated.email}`,
      request,
    });

    return NextResponse.json({ ok: true, message: 'Admin updated successfully.', data: updated });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate email, phone, username, or employee code.' }, { status: 409 });
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid input format.' }, { status: 400 });
    console.error('[api/admin/admins/[id]:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    if (id === auth.admin.id) return NextResponse.json({ ok: false, error: 'You cannot delete your own account.' }, { status: 400 });

    const res = await query(
      `UPDATE admins SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL RETURNING id, email`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Admin not found.' }, { status: 404 });

    await logAdminActivity({
      account: auth.admin,
      module: 'admins',
      action: 'delete',
      entityType: 'admins',
      entityId: id,
      description: `Deleted admin ${res.rows[0].email}`,
      request,
    });

    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/admins/[id]:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
