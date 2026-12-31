import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { requireManager } from '@/lib/middlewares/manager';

const patchSchema = z.object({ full_name: z.string().trim().min(2).max(150).optional(), phone: z.string().trim().max(30).nullable().optional() });

export async function GET() {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT m.id, m.branch_id, b.name AS branch_name, m.full_name, m.email, m.phone, m.designation, m.salary, r.name AS role_name, m.status, m.last_login_at
       FROM managers m LEFT JOIN branches b ON b.id = m.branch_id LEFT JOIN manager_roles r ON r.id = m.role_id
       WHERE m.id = $1 AND m.deleted_at IS NULL LIMIT 1`,
      [auth.manager.id]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] || null });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireManager();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const sets = [];
    const vals = [];
    if (parsed.data.full_name !== undefined) { vals.push(parsed.data.full_name); sets.push(`full_name = $${vals.length}`); }
    if (parsed.data.phone !== undefined) { vals.push(normalizePhone(parsed.data.phone)); sets.push(`phone = $${vals.length}`); }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(auth.manager.id);
    const res = await query(`UPDATE managers SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, full_name, email, phone`, vals);
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
