import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { hashAdminPassword, logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  branch_id: z.string().uuid('Branch is required for managers.'),
  role_id: z.string().uuid(),
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  password: z.string().min(6),
  designation: z.string().trim().max(120).optional().or(z.literal('')),
  salary: z.coerce.number().min(0).default(0),
  status: z.enum(['active', 'inactive', 'suspended', 'on_leave', 'terminated']).default('active'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const branchId = (searchParams.get('branch_id') || '').trim();

    const clauses = ['m.deleted_at IS NULL'];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(m.full_name ILIKE $${i} OR m.email ILIKE $${i} OR COALESCE(m.phone,'') ILIKE $${i})`);
    }
    if (branchId) { params.push(branchId); clauses.push(`m.branch_id = $${params.length}`); }

    const [rowsRes, branchesRes, rolesRes, desigRes] = await Promise.all([
      query(
        `SELECT m.id, m.branch_id, b.name AS branch_name, m.role_id, r.name AS role_name,
                m.employee_code, m.full_name, m.email, m.phone, m.designation, m.salary,
                m.status, m.is_active, m.last_login_at, m.created_at
         FROM managers m
         LEFT JOIN branches b ON b.id = m.branch_id
         LEFT JOIN manager_roles r ON r.id = m.role_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY m.created_at DESC`,
        params
      ),
      query(`SELECT id, code, name FROM branches WHERE deleted_at IS NULL ORDER BY is_main DESC, name ASC`),
      query(`SELECT id, name, slug FROM manager_roles ORDER BY name ASC`),
      query(`SELECT id, name, base_salary FROM designations WHERE (account_type = 'manager') AND deleted_at IS NULL ORDER BY name ASC`).catch(() => ({ rows: [] })),
    ]);

    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { branches: branchesRes.rows, roles: rolesRes.rows, designations: desigRes.rows },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/managers:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const hash = await hashAdminPassword(d.password);

    const created = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO managers (branch_id, role_id, full_name, email, phone, password, designation, salary, status, is_active, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING id, branch_id, role_id, full_name, email, phone, designation, salary, status, is_active, created_at`,
        [d.branch_id, d.role_id, d.full_name, d.email.toLowerCase(), d.phone || null, hash, d.designation || null, d.salary, d.status, d.status === 'active', auth.admin.id]
      );
      await client.query(
        `INSERT INTO manager_branches (manager_id, branch_id, is_primary, assigned_by) VALUES ($1,$2,TRUE,$3) ON CONFLICT DO NOTHING`,
        [res.rows[0].id, d.branch_id, auth.admin.id]
      );
      return res.rows[0];
    });

    await logAdminActivity({ account: auth.admin, branchId: d.branch_id, module: 'managers', action: 'create', entityType: 'managers', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Manager created.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Email or phone already exists.' }, { status: 409 });
    console.error('[api/admin/managers:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Manager id required.' }, { status: 400 });
    await query(`UPDATE managers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/managers:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
