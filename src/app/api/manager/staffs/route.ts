import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { hashManagerPassword, requireManagerPermission } from '@/lib/middlewares/manager';

const createSchema = z.object({
  role_id: z.string().uuid(),
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  password: z.string().min(6),
  designation: z.string().trim().max(120).optional().or(z.literal('')),
  salary: z.coerce.number().min(0).default(0),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    const [rowsRes, rolesRes] = await Promise.all([
      query(
        `SELECT s.id, s.full_name, s.email, s.phone, s.designation, s.salary, s.status, r.name AS role_name
         FROM staff s LEFT JOIN staff_roles r ON r.id = s.role_id
         WHERE s.branch_id = $1 AND s.deleted_at IS NULL ORDER BY s.created_at DESC`,
        [branchId]
      ),
      query(`SELECT id, name FROM staff_roles ORDER BY name ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { roles: rolesRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 400 });
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const hash = await hashManagerPassword(d.password);
    const created = await withTransaction(async (client) => {
      const r = await client.query(
        `INSERT INTO staff (branch_id, manager_id, role_id, full_name, email, phone, password, designation, salary, status, is_active, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active',TRUE,$2,'manager')
         RETURNING id, branch_id, full_name, email, phone, designation, salary, status`,
        [branchId, auth.manager.id, d.role_id, d.full_name, d.email.toLowerCase(), d.phone || null, hash, d.designation || null, d.salary]
      );
      await client.query(`INSERT INTO staff_branches (staff_id, branch_id, is_primary, assigned_by, assigned_by_type) VALUES ($1,$2,TRUE,$3,'manager') ON CONFLICT DO NOTHING`, [r.rows[0].id, branchId, auth.manager.id]);
      return r.rows[0];
    });
    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Email or phone already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
