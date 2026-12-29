import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const TABLE_MAP = {
  admin: 'admin_modules',
  manager: 'manager_modules',
  staff: 'staff_modules',
};
const LINK_MAP = {
  admin: 'admin_module_permissions',
  manager: 'manager_module_permissions',
  staff: 'staff_module_permissions',
};

const createSchema = z.object({
  panel: z.enum(['admin', 'manager', 'staff']).default('admin'),
  code: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(120),
  group_name: z.string().trim().min(2).max(80).default('General'),
  route_path: z.string().trim().min(1).max(200),
  permission_id: z.string().uuid().nullable().optional(),
  sort_order: z.coerce.number().int().default(50),
  is_active: z.boolean().default(true),
});

const patchSchema = z.object({
  panel: z.enum(['admin', 'manager', 'staff']).default('admin'),
  id: z.string().uuid(),
  is_active: z.boolean().optional(),
  permission_id: z.string().uuid().nullable().optional(),
  sort_order: z.coerce.number().int().optional(),
  group_name: z.string().trim().min(2).max(80).optional(),
});

function toSlug(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('modules.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const panel = searchParams.get('panel') || 'admin';
    const table = TABLE_MAP[panel] || 'admin_modules';

    const [modRes, permRes] = await Promise.all([
      query(
        `SELECT m.id, m.code, m.name, m.slug, m.group_name, m.route_path, m.sort_order, m.is_active,
                m.permission_id, p.code AS permission_code, p.name AS permission_name
         FROM ${table} m
         LEFT JOIN permissions p ON p.id = m.permission_id
         ORDER BY m.sort_order ASC, m.name ASC`
      ),
      query(`SELECT id, module, action, code, name FROM permissions ORDER BY module ASC, code ASC`),
    ]);

    return NextResponse.json({
      ok: true,
      data: modRes.rows,
      meta: { panel, permissions: permRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[admin/modules:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('modules.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const table = TABLE_MAP[d.panel];
    const linkTable = LINK_MAP[d.panel];

    const res = await query(
      `INSERT INTO ${table} (code, name, slug, group_name, route_path, permission_id, sort_order, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, code, name, slug, group_name, route_path, permission_id, sort_order, is_active`,
      [d.code, d.name, toSlug(d.name), d.group_name, d.route_path, d.permission_id || null, d.sort_order, d.is_active]
    );
    const mod = res.rows[0];
    if (mod.permission_id) {
      await query(
        `INSERT INTO ${linkTable} (module_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [mod.id, mod.permission_id]
      );
    }
    await logAdminActivity({ account: auth.admin, module: 'modules', action: 'create', entityType: table, entityId: mod.id, request });
    return NextResponse.json({ ok: true, message: 'Module created.', data: mod }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Module code, slug, or route already exists.' }, { status: 409 });
    console.error('[admin/modules:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('modules.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;
    const table = TABLE_MAP[d.panel];
    const linkTable = LINK_MAP[d.panel];
    const sets = [];
    const vals = [];
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    if (d.permission_id !== undefined) { vals.push(d.permission_id); sets.push(`permission_id = $${vals.length}`); }
    if (d.sort_order !== undefined) { vals.push(d.sort_order); sets.push(`sort_order = $${vals.length}`); }
    if (d.group_name !== undefined) { vals.push(d.group_name); sets.push(`group_name = $${vals.length}`); }
    if (sets.length === 0) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });

    vals.push(d.id);
    const res = await query(
      `UPDATE ${table} SET ${sets.join(', ')} WHERE id = $${vals.length}
       RETURNING id, code, name, group_name, route_path, permission_id, sort_order, is_active`,
      vals
    );
    const mod = res.rows[0];
    if (!mod) return NextResponse.json({ ok: false, error: 'Module not found.' }, { status: 404 });

    if (d.permission_id !== undefined) {
      await query(`DELETE FROM ${linkTable} WHERE module_id = $1`, [mod.id]);
      if (mod.permission_id) {
        await query(`INSERT INTO ${linkTable} (module_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [mod.id, mod.permission_id]);
      }
    }
    await logAdminActivity({ account: auth.admin, module: 'modules', action: 'update', entityType: table, entityId: mod.id, newValues: mod, request });
    return NextResponse.json({ ok: true, data: mod });
  } catch (err) {
    console.error('[admin/modules:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
