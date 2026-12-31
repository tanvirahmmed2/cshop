import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { hashAdminPassword, logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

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
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;

    const [rowsRes, rolesRes] = await Promise.all([
      query(
        `SELECT s.id, s.role_id, r.name AS role_name,
                s.full_name, s.email, s.phone, s.designation, s.salary, s.status, s.is_active, s.created_at
         FROM staff s
         LEFT JOIN staff_roles r ON r.id = s.role_id
         WHERE s.deleted_at IS NULL
         ORDER BY s.created_at DESC`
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
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const hash = await hashAdminPassword(d.password);

    const created = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO staff (role_id, full_name, email, phone, password, designation, salary, status, is_active, created_by, created_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'active',TRUE,$8,'admin')
         RETURNING id, role_id, full_name, email, phone, designation, salary, status`,
        [d.role_id, d.full_name, d.email.toLowerCase(), normalizePhone(d.phone), hash, d.designation || null, d.salary, auth.admin.id]
      );
      return res.rows[0];
    });
    await logAdminActivity({ account: auth.admin, module: 'staffs', action: 'create', entityType: 'staff', entityId: created.id, request });
    return NextResponse.json({ ok: true, message: 'Staff created.', data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Email or phone already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Staff id required.' }, { status: 400 });
    await query(`UPDATE staff SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
