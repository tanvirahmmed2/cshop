import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(v) {
  return String(v || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional().or(z.literal('')),
  permission_ids: z.array(z.string().uuid()).default([]),
});

const patchRoleSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  permission_ids: z.array(z.string().uuid()).optional(),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;

    const [rolesRes, permsRes] = await Promise.all([
      query(
        `SELECT r.id, r.name, r.slug, r.description, r.is_system, r.created_at,
                ARRAY_REMOVE(ARRAY_AGG(rp.permission_id), NULL) AS permission_ids
         FROM admin_roles r
         LEFT JOIN admin_role_permissions rp ON rp.role_id = r.id
         GROUP BY r.id
         ORDER BY r.is_system DESC, r.name ASC`
      ),
      query(`SELECT id, module, action, code, name, description FROM permissions ORDER BY module ASC, code ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rolesRes.rows, meta: { permissions: permsRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/admins/roles:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createRoleSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const role = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO admin_roles (name, slug, description, is_system)
         VALUES ($1, $2, $3, FALSE)
         RETURNING id, name, slug, description, is_system, created_at`,
        [d.name, toSlug(d.name), d.description || null]
      );
      const r = res.rows[0];
      for (const pid of d.permission_ids) {
        await client.query(
          `INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [r.id, pid]
        );
      }
      return { ...r, permission_ids: d.permission_ids };
    });

    await logAdminActivity({ account: auth.admin, module: 'admins', action: 'create_role', entityType: 'admin_roles', entityId: role.id, description: `Created admin role ${role.name}`, request });
    return NextResponse.json({ ok: true, message: 'Admin role created.', data: role }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Role name or slug already exists.' }, { status: 409 });
    console.error('[api/admin/admins/roles:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchRoleSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const role = await withTransaction(async (client) => {
      const sets = [];
      const vals = [];
      if (d.name !== undefined) { vals.push(d.name); sets.push(`name = $${vals.length}`); }
      if (d.description !== undefined) { vals.push(d.description || null); sets.push(`description = $${vals.length}`); }
      let row = null;
      if (sets.length) {
        vals.push(d.id);
        const r = await client.query(`UPDATE admin_roles SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, name, slug, description, is_system`, vals);
        row = r.rows[0];
      } else {
        const r = await client.query(`SELECT id, name, slug, description, is_system FROM admin_roles WHERE id = $1`, [d.id]);
        row = r.rows[0];
      }
      if (!row) return null;
      if (d.permission_ids !== undefined) {
        await client.query(`DELETE FROM admin_role_permissions WHERE role_id = $1`, [d.id]);
        for (const pid of d.permission_ids) {
          await client.query(`INSERT INTO admin_role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [d.id, pid]);
        }
      }
      return row;
    });
    if (!role) return NextResponse.json({ ok: false, error: 'Role not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'admins', action: 'update_role', entityType: 'admin_roles', entityId: role.id, description: `Updated admin role ${role.name}`, request });
    return NextResponse.json({ ok: true, message: 'Role updated.', data: role });
  } catch (err) {
    console.error('[api/admin/admins/roles:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Role id required.' }, { status: 400 });

    const res = await query(`DELETE FROM admin_roles WHERE id = $1 AND is_system = FALSE RETURNING id, name`, [id]);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Cannot delete system role or role not found.' }, { status: 400 });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Role is assigned to existing admins.' }, { status: 400 });
    console.error('[api/admin/admins/roles:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
