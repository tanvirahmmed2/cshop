import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  role_id: z.string().uuid(),
  permission_ids: z.array(z.string().uuid()),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const [rolesRes, permsRes] = await Promise.all([
      query(
        `SELECT r.id, r.name, r.slug, ARRAY_REMOVE(ARRAY_AGG(rp.permission_id), NULL) AS permission_ids
         FROM manager_roles r LEFT JOIN manager_role_permissions rp ON rp.role_id = r.id
         GROUP BY r.id ORDER BY r.name ASC`
      ),
      query(`SELECT id, module, action, code, name FROM permissions ORDER BY module ASC, code ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rolesRes.rows, meta: { permissions: permsRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('managers.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    await withTransaction(async (client) => {
      await client.query(`DELETE FROM manager_role_permissions WHERE role_id = $1`, [parsed.data.role_id]);
      for (const pid of parsed.data.permission_ids) {
        await client.query(`INSERT INTO manager_role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [parsed.data.role_id, pid]);
      }
    });
    return NextResponse.json({ ok: true, message: 'Manager permissions updated.' });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
