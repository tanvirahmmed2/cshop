import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { requireStaff } from '@/lib/middlewares/staff';

const patchSchema = z.object({ full_name: z.string().trim().min(2).max(150).optional(), phone: z.string().trim().max(30).nullable().optional() });

export async function GET() {
  try {
    const auth = await requireStaff();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT st.id, st.branch_id, b.name AS branch_name, b.code AS branch_code, st.full_name, st.email,
              st.phone, st.designation, st.salary, r.name AS role_name, st.status, st.last_login_at
       FROM staff st LEFT JOIN branches b ON b.id = st.branch_id LEFT JOIN staff_roles r ON r.id = st.role_id
       WHERE st.id = $1 AND st.deleted_at IS NULL LIMIT 1`,
      [auth.staff.id]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] || null, meta: { permissions: auth.staff.permissions } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireStaff();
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
    vals.push(auth.staff.id);
    const res = await query(`UPDATE staff SET ${sets.join(', ')} WHERE id = $${vals.length} RETURNING id, full_name, email, phone`, vals);
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
