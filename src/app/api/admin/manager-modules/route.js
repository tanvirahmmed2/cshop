import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  id: z.string().uuid(),
  permission_id: z.string().uuid().nullable().optional(),
  sort_order: z.coerce.number().int().optional(),
  is_active: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('modules.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const group = (searchParams.get('group') || '').trim();
    const status = (searchParams.get('status') || '').trim().toLowerCase();

    const clauses = [];
    const params = [];

    if (search) {
      params.push(`%${search}%`);
      const idx = params.length;
      clauses.push(`(m.name ILIKE $${idx} OR m.code ILIKE $${idx} OR m.route_path ILIKE $${idx} OR m.group_name ILIKE $${idx})`);
    }
    if (group) {
      params.push(group);
      clauses.push(`m.group_name = $${params.length}`);
    }
    if (status === 'active') {
      clauses.push('m.is_active = TRUE');
    } else if (status === 'inactive') {
      clauses.push('m.is_active = FALSE');
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

    const [modRes, groupRes, permRes] = await Promise.all([
      query(
        `SELECT m.id, m.code, m.name, m.slug, m.group_name, m.route_path, m.icon, m.description,
                m.permission_id, m.sort_order, m.is_active, m.created_at, m.updated_at,
                p.code AS permission_code, p.name AS permission_name
         FROM manager_modules m
         LEFT JOIN permissions p ON p.id = m.permission_id
         ${whereSql}
         ORDER BY m.sort_order ASC, m.name ASC`,
        params
      ),
      query(`SELECT DISTINCT group_name FROM manager_modules ORDER BY group_name ASC`),
      query(`SELECT id, module, action, code, name FROM permissions ORDER BY module ASC, code ASC`),
    ]);

    return NextResponse.json({
      ok: true,
      data: modRes.rows,
      meta: {
        groups: groupRes.rows.map((r) => r.group_name),
        permissions: permRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/manager-modules:GET]', err.message);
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
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' },
        { status: 422 }
      );
    }

    const d = parsed.data;
    const sets = [];
    const vals = [];

    if (d.permission_id !== undefined) { vals.push(d.permission_id || null); sets.push(`permission_id = $${vals.length}`); }
    if (d.sort_order !== undefined) { vals.push(d.sort_order); sets.push(`sort_order = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }

    if (sets.length === 0) {
      return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    }
    sets.push('updated_at = NOW()');
    vals.push(d.id);

    const updated = await withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE manager_modules
         SET ${sets.join(', ')}
         WHERE id = $${vals.length}
         RETURNING id, code, name, slug, group_name, route_path, icon, description,
                   permission_id, sort_order, is_active, created_at, updated_at`,
        vals
      );
      const row = res.rows[0];
      if (!row) return null;

      if (d.permission_id !== undefined) {
        await client.query(`DELETE FROM manager_module_permissions WHERE module_id = $1`, [row.id]);
        if (row.permission_id) {
          await client.query(
            `INSERT INTO manager_module_permissions (module_id, permission_id)
             VALUES ($1, $2)
             ON CONFLICT DO NOTHING`,
            [row.id, row.permission_id]
          );
        }
      }
      return row;
    });

    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Manager module not found.' }, { status: 404 });
    }

    await logAdminActivity({
      account: auth.admin,
      module: 'manager-modules',
      action: 'update',
      entityType: 'manager_modules',
      entityId: updated.id,
      newValues: updated,
      request,
    });

    return NextResponse.json({ ok: true, message: 'Manager module updated.', data: updated });
  } catch (err) {
    if (err?.code === '23503') {
      return NextResponse.json({ ok: false, error: 'Selected permission does not exist.' }, { status: 400 });
    }
    console.error('[api/admin/manager-modules:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
