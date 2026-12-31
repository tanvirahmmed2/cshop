import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const assignSchema = z.object({
  staff_id: z.string().uuid(),
  permissions: z.array(z.object({
    permission_id: z.string().uuid(),
    effect: z.enum(['allow', 'deny']).default('allow'),
  })),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const staffId = (new URL(request.url).searchParams.get('staff_id') || '').trim();
    const [permsRes, staffRes, assignedRes] = await Promise.all([
      query(`SELECT id, module, action, code, name FROM permissions ORDER BY module ASC, code ASC`),
      query(`SELECT id, full_name, email, branch_id, role_id FROM staff WHERE deleted_at IS NULL ORDER BY full_name ASC`),
      staffId
        ? query(`SELECT sp.permission_id, sp.effect, p.code FROM staff_permissions sp JOIN permissions p ON p.id = sp.permission_id WHERE sp.staff_id = $1`, [staffId])
        : Promise.resolve({ rows: [] }),
    ]);
    return NextResponse.json({ ok: true, data: assignedRes.rows, meta: { permissions: permsRes.rows, staffs: staffRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/staffs/permissions:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('staff.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const { staff_id, permissions } = parsed.data;

    await withTransaction(async (client) => {
      await client.query(`DELETE FROM staff_permissions WHERE staff_id = $1`, [staff_id]);
      for (const item of permissions) {
        await client.query(
          `INSERT INTO staff_permissions (staff_id, permission_id, effect, granted_by, granted_by_type)
           VALUES ($1, $2, $3, $4, 'admin')
           ON CONFLICT (staff_id, permission_id) DO UPDATE SET effect = EXCLUDED.effect, updated_at = NOW()`,
          [staff_id, item.permission_id, item.effect, auth.admin.id]
        );
      }
    });
    await logAdminActivity({ account: auth.admin, module: 'staffs', action: 'assign_permissions', entityType: 'staff', entityId: staff_id, request });
    return NextResponse.json({ ok: true, message: 'Staff permissions updated.' });
  } catch (err) {
    console.error('[api/admin/staffs/permissions:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
