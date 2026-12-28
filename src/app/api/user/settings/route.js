import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { hashUserPassword, logUserActivity, requireUser, verifyUserPassword } from '@/lib/middlewares/user';

const profileSchema = z.object({
  action: z.literal('profile').optional(),
  full_name: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  gender: z.enum(['male', 'female', 'other', 'prefer_not_to_say']).nullable().optional().or(z.literal('')),
  date_of_birth: z.string().nullable().optional().or(z.literal('')),
});

const passwordSchema = z.object({
  action: z.literal('password'),
  current_password: z.string().min(1),
  new_password: z.string().min(8, 'New password must be at least 8 characters'),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, full_name, email, phone, username, gender, date_of_birth, loyalty_points, total_orders, total_spent,
              email_verified_at, phone_verified_at, created_at
       FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
      [auth.user.id]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] || null });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/settings:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);

    if (body?.action === 'password') {
      const parsed = passwordSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
      const ex = await query(`SELECT password FROM users WHERE id = $1 LIMIT 1`, [auth.user.id]);
      const valid = await verifyUserPassword(parsed.data.current_password, ex.rows[0]?.password);
      if (!valid) return NextResponse.json({ ok: false, error: 'Current password is incorrect.' }, { status: 400 });
      const hash = await hashUserPassword(parsed.data.new_password);
      await query(`UPDATE users SET password = $1, password_changed_at = NOW(), updated_at = NOW() WHERE id = $2`, [hash, auth.user.id]);
      await logUserActivity({ account: auth.user, module: 'settings', action: 'change_password', entityType: 'users', entityId: auth.user.id, request });
      return NextResponse.json({ ok: true, message: 'Password updated successfully.' });
    }

    const parsed = profileSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const phone = d.phone ? d.phone.trim() : null;

    const updated = await withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE users
         SET full_name = $1, phone = $2, gender = $3, date_of_birth = $4::date, updated_at = NOW()
         WHERE id = $5 AND deleted_at IS NULL
         RETURNING id, full_name, email, phone, gender, date_of_birth`,
        [d.full_name, phone, d.gender || null, d.date_of_birth || null, auth.user.id]
      );
      if (phone) {
        const custRes = await client.query(
          `UPDATE customers SET user_id = $1, updated_at = NOW()
           WHERE phone = $2 AND (user_id IS NULL OR user_id = $1)
           RETURNING id`,
          [auth.user.id, phone]
        );
        if (custRes.rows[0]) {
          await client.query(`UPDATE orders SET user_id = $1, updated_at = NOW() WHERE customer_id = $2 AND user_id IS NULL`, [auth.user.id, custRes.rows[0].id]);
        }
      }
      return res.rows[0];
    });
    await logUserActivity({ account: auth.user, module: 'settings', action: 'update_profile', entityType: 'users', entityId: auth.user.id, request });
    return NextResponse.json({ ok: true, message: 'Profile updated.', data: updated });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Phone number is already used by another account.' }, { status: 409 });
    console.error('[api/user/settings:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
