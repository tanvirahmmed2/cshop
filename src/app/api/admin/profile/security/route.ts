import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { hashAdminPassword, logAdminActivity, requireAdmin, verifyAdminPassword } from '@/lib/middlewares/admin';

const schema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(6, 'New password must be at least 6 characters'),
});

export async function PATCH(request) {
  try {
    const auth = await requireAdmin();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });

    const ex = await query(`SELECT password FROM admins WHERE id = $1 LIMIT 1`, [auth.admin.id]);
    const ok = await verifyAdminPassword(parsed.data.current_password, ex.rows[0]?.password);
    if (!ok) return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 400 });

    const hash = await hashAdminPassword(parsed.data.new_password);
    await query(`UPDATE admins SET password = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`, [hash, auth.admin.id]);
    await logAdminActivity({ account: auth.admin, module: 'profile', action: 'change_password', entityType: 'admins', entityId: auth.admin.id, request });
    return NextResponse.json({ ok: true, message: 'Password updated successfully.' });
  } catch (err) {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
