import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { hashAdminPassword, logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  username: z.string().trim().max(100).optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  designation: z.string().trim().max(120).optional().or(z.literal('')),
  employee_code: z.string().trim().max(40).optional().or(z.literal('')),
  role_id: z.string().uuid(),
  is_super_admin: z.boolean().default(false),
  status: z.enum(['active', 'inactive', 'suspended', 'terminated']).default('active'),
  permission_ids: z.array(z.string().uuid()).optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const roleId = (searchParams.get('role_id') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['a.deleted_at IS NULL'];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(a.full_name ILIKE $${i} OR a.email ILIKE $${i} OR COALESCE(a.phone,'') ILIKE $${i} OR COALESCE(a.designation,'') ILIKE $${i})`);
    }
    if (roleId) {
      params.push(roleId);
      clauses.push(`a.role_id = $${params.length}`);
    }

    const whereSql = clauses.join(' AND ');
    const [countRes, rowsRes, rolesRes, permsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM admins a WHERE ${whereSql}`, params),
      query(
        `SELECT a.id, a.role_id, r.name AS role_name, r.slug AS role_slug, a.employee_code,
                a.full_name, a.email, a.phone, a.username, a.designation, a.is_super_admin,
                a.status, a.is_active, a.last_login_at, a.created_at
         FROM admins a
         LEFT JOIN admin_roles r ON r.id = a.role_id
         WHERE ${whereSql}
         ORDER BY a.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(
        `SELECT r.id, r.name, r.slug, r.description, r.is_system,
                ARRAY_REMOVE(ARRAY_AGG(rp.permission_id), NULL) AS permission_ids
         FROM admin_roles r
         LEFT JOIN admin_role_permissions rp ON rp.role_id = r.id
         GROUP BY r.id
         ORDER BY r.is_system DESC, r.name ASC`
      ),
      query(`SELECT id, module, action, code, name, description FROM permissions ORDER BY module ASC, code ASC`),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
        roles: rolesRes.rows,
        permissions: permsRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/admins:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const passwordHash = await hashAdminPassword(d.password);

    const created = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO admins
           (role_id, employee_code, full_name, email, phone, username, password, designation, is_super_admin, status, is_active, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id, role_id, employee_code, full_name, email, phone, username, designation, is_super_admin, status, is_active, created_at`,
        [
          d.role_id,
          d.employee_code || null,
          d.full_name,
          d.email.toLowerCase(),
          d.phone || null,
          d.username || null,
          passwordHash,
          d.designation || null,
          d.is_super_admin,
          d.status,
          d.status === 'active',
          auth.admin.id,
        ]
      );
      const admin = res.rows[0];

      if (Array.isArray(d.permission_ids) && d.permission_ids.length > 0) {
        for (const pid of d.permission_ids) {
          await client.query(
            `INSERT INTO admin_permissions (admin_id, permission_id, effect, granted_by)
             VALUES ($1, $2, 'allow', $3)
             ON CONFLICT (admin_id, permission_id) DO UPDATE SET effect = 'allow'`,
            [admin.id, pid, auth.admin.id]
          );
        }
      }
      return admin;
    });

    await logAdminActivity({
      account: auth.admin,
      module: 'admins',
      action: 'create',
      entityType: 'admins',
      entityId: created.id,
      description: `Created admin ${created.email}`,
      request,
    });

    return NextResponse.json({ ok: true, message: 'Admin created successfully.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Email, phone, username, or employee code already exists.' }, { status: 409 });
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Selected role or permission does not exist.' }, { status: 400 });
    console.error('[api/admin/admins:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('admins.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Admin id is required.' }, { status: 400 });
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
    console.error('[api/admin/admins:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
