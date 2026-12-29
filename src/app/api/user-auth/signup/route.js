import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { sendMail } from '@/lib/database/mailer';
import { createUserSession, generateUserToken, hashUserPassword, hashUserToken, logUserLogin } from '@/lib/middlewares/user';

const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(150),
  email: z.string().trim().email('Valid email required'),
  phone: z.string().trim().min(6).max(30).optional().or(z.literal('')),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const email = parsed.data.email.toLowerCase();
    const phone = parsed.data.phone ? parsed.data.phone.trim() : null;

    const dup = await query(
      `SELECT id FROM users WHERE deleted_at IS NULL AND (LOWER(email) = $1 OR ($2::text IS NOT NULL AND phone = $2)) LIMIT 1`,
      [email, phone]
    );
    if (dup.rowCount > 0) {
      return NextResponse.json({ ok: false, error: 'An account with this email or phone already exists.' }, { status: 409 });
    }

    const passwordHash = await hashUserPassword(parsed.data.password);

    const { user, linkedCustomer } = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         RETURNING id, full_name, email, phone, created_at`,
        [parsed.data.full_name, email, phone, passwordHash]
      );
      const createdUser = res.rows[0];
      let matchedCustomer = null;

      if (phone) {
        const custRes = await client.query(
          `UPDATE customers
           SET user_id = $1, updated_at = NOW()
           WHERE phone = $2 AND (user_id IS NULL OR user_id = $1)
           RETURNING id, name, phone, user_id`,
          [createdUser.id, phone]
        );
        if (custRes.rows[0]) {
          matchedCustomer = custRes.rows[0];
          await client.query(
            `UPDATE orders
             SET user_id = $1, updated_at = NOW()
             WHERE customer_id = $2 AND user_id IS NULL`,
            [createdUser.id, matchedCustomer.id]
          );
        }
      }

      return { user: createdUser, linkedCustomer: matchedCustomer };
    });

    const rawToken = generateUserToken(32);
    const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || null;
    await query(
      `INSERT INTO auth_tokens (account_type, account_id, token_hash, token_type, expires_at, request_ip)
       VALUES ('user', $1, $2, 'email_verify', NOW() + INTERVAL '24 hours', $3)`,
      [user.id, hashUserToken(rawToken), ip]
    ).catch(() => {});

    const base = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
    await sendMail({
      to: user.email,
      subject: 'Verify your Monihari account',
      text: `Hello ${user.full_name}, verify here: ${base}/user-auth/verify?token=${rawToken}`,
    }).catch(() => {});

    const { sessionId } = await createUserSession(user.id, request);
    await logUserLogin({ accountId: user.id, identifier: email, status: 'success', sessionId, request });

    return NextResponse.json(
      {
        ok: true,
        message: linkedCustomer ? 'Account created and linked to your existing customer history.' : 'Account created',
        data: { ...user, panel: 'user', linked_customer_id: linkedCustomer?.id || null },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === '23505') {
      return NextResponse.json({ ok: false, error: 'An account with this email or phone already exists.' }, { status: 409 });
    }
    console.error('[user-auth/signup:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
