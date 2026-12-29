import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { hashStaffPassword, requireStaff, verifyStaffPassword } from '@/lib/middlewares/staff';

const schema = z.object({ current_password: z.string().min(1), new_password: z.string().min(6) });

export async function PATCH(request) {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const ex = await query(`SELECT password FROM staff WHERE id = $1 LIMIT 1`, [auth.staff.id]);
    const ok = await verifyStaffPassword(parsed.data.current_password, ex.rows[0]?.password);
    if (!ok) return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 400 });
    const hash = await hashStaffPassword(parsed.data.new_password);
    await query(`UPDATE staff SET password = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`, [hash, auth.staff.id]);
    return NextResponse.json({ ok: true, message: 'Password updated.' });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
