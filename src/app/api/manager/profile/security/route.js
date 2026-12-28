import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { hashManagerPassword, requireManager, verifyManagerPassword } from '@/lib/middlewares/manager';

const schema = z.object({ current_password: z.string().min(1), new_password: z.string().min(6) });

export async function PATCH(request) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const ex = await query(`SELECT password FROM managers WHERE id = $1 LIMIT 1`, [auth.manager.id]);
    const ok = await verifyManagerPassword(parsed.data.current_password, ex.rows[0]?.password);
    if (!ok) return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 400 });
    const hash = await hashManagerPassword(parsed.data.new_password);
    await query(`UPDATE managers SET password = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`, [hash, auth.manager.id]);
    return NextResponse.json({ ok: true, message: 'Password updated.' });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
