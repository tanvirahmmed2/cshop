import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function toSlug(s) {
  return String(s || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || `des-${Date.now()}`;
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(120),
  department: z.string().trim().max(100).optional().or(z.literal('')),
  description: z.string().trim().max(1000).optional().or(z.literal('')),
  base_salary: z.coerce.number().min(0).default(0),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, account_type, name, slug, department, description, base_salary, is_active, created_at
       FROM designations WHERE account_type = 'staff' AND deleted_at IS NULL ORDER BY name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/staffs/designations:GET]', err.message);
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
    const res = await query(
      `INSERT INTO designations (account_type, name, slug, department, description, base_salary, is_active)
       VALUES ('staff', $1, $2, $3, $4, $5, TRUE)
       RETURNING id, account_type, name, slug, department, description, base_salary, is_active, created_at`,
      [d.name, toSlug(d.name), d.department || null, d.description || null, d.base_salary]
    );
    await logAdminActivity({ account: auth.admin, module: 'staffs', action: 'create_designation', entityType: 'designations', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Designation already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });
    await query(`UPDATE designations SET deleted_at = NOW(), is_active = FALSE WHERE id = $1 AND account_type = 'staff'`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
