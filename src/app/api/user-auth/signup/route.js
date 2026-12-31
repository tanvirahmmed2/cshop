import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import {
  createAndSendEmailVerificationCode,
  createAndSendSmsVerificationCode,
  getUserSession,
  hashUserPassword,
  isSafeRedirectPath,
  maskPhone,
  normalizePhone,
  syncCustomerByPhone,
} from '@/lib/middlewares/user';

const signupSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(150),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z
    .string()
    .trim()
    .min(6, 'Please enter a valid phone number.')
    .max(30, 'Phone number is too long.')
    .regex(/^[+\d\s\-()]+$/, 'Please enter a valid phone number.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  next: z.string().optional().nullable(),
});

export async function POST(request) {
  try {
    const active = await getUserSession();
    if (active) {
      return NextResponse.json({ ok: false, error: 'You are already signed in.' }, { status: 403 });
    }
    const body = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' },
        { status: 422 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const phone = normalizePhone(parsed.data.phone);
    if (!phone || phone.replace(/\D/g, '').length < 6) {
      return NextResponse.json({ ok: false, error: 'Please enter a valid phone number.' }, { status: 422 });
    }

    const dup = await query(
      `SELECT LOWER(email) = $1 AS email_match,
              (phone = $2 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $2) AS phone_match
       FROM users
       WHERE deleted_at IS NULL
         AND (
           LOWER(email) = $1
           OR phone = $2
           OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $2
         )
       LIMIT 5`,
      [email, phone]
    );

    if (dup.rowCount > 0) {
      const emailTaken = dup.rows.some((r) => r.email_match);
      const phoneTaken = dup.rows.some((r) => r.phone_match);
      let message = 'This account already exists. Please sign in.';
      if (emailTaken && phoneTaken) {
        message = 'This email and phone number are already linked to an account. Please sign in.';
      } else if (emailTaken) {
        message = 'This email is already linked to an account. Please sign in.';
      } else if (phoneTaken) {
        message = 'This phone number is already linked to an account. Please sign in.';
      }
      return NextResponse.json(
        {
          ok: false,
          code: 'ACCOUNT_EXISTS',
          field: emailTaken && phoneTaken ? 'both' : emailTaken ? 'email' : 'phone',
          error: message,
        },
        { status: 409 }
      );
    }

    // Check BEFORE syncCustomerByPhone creates a new customer record
    const existingCustRes = await query(
      `SELECT id
       FROM customers
       WHERE phone = $1
          OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $1
       LIMIT 1`,
      [phone]
    );
    const hadExistingCustomer = Boolean(existingCustRes.rows[0]);

    const passwordHash = await hashUserPassword(parsed.data.password);

    const { user, linkedCustomer } = await withTransaction(async (client) => {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password, is_verified, is_active)
         VALUES ($1, $2, $3, $4, FALSE, TRUE)
         RETURNING id, full_name, email, phone, is_verified, created_at`,
        [parsed.data.full_name, email, phone, passwordHash]
      );
      const createdUser = res.rows[0];
      const matchedCustomer = await syncCustomerByPhone(client, {
        userId: createdUser.id,
        fullName: createdUser.full_name,
        phone: createdUser.phone,
      });

      return { user: createdUser, linkedCustomer: matchedCustomer };
    });

    // If a customer already existed with this phone number, send OTP via SMS; otherwise via email
    const otpStatus = hadExistingCustomer
      ? await createAndSendSmsVerificationCode({
          userId: user.id,
          phone: user.phone,
          fullName: user.full_name,
          request,
        })
      : await createAndSendEmailVerificationCode({
          userId: user.id,
          email: user.email,
          fullName: user.full_name,
          request,
        });

    const channel = hadExistingCustomer ? 'sms' : 'email';
    const maskedPhone = maskPhone(user.phone);
    const safeNext = isSafeRedirectPath(parsed.data.next);
    const verifyParams = new URLSearchParams({ email: user.email, channel });
    if (channel === 'sms' && maskedPhone) verifyParams.set('phone', maskedPhone);
    if (safeNext) verifyParams.set('next', safeNext);

    return NextResponse.json(
      {
        ok: true,
        requiresVerification: true,
        channel,
        phone: channel === 'sms' ? maskedPhone : null,
        mailConfigured: channel === 'email' ? Boolean(otpStatus.mailConfigured) : undefined,
        smsConfigured: channel === 'sms' ? Boolean(otpStatus.configured) : undefined,
        redirectTo: `/verify?${verifyParams.toString()}`,
        message:
          channel === 'sms'
            ? `Verification code sent via SMS to ${maskedPhone}.`
            : 'Verification code sent to your email.',
        data: {
          ...user,
          panel: 'user',
          linked_customer_id: linkedCustomer?.id || null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err?.code === '23505') {
      return NextResponse.json(
        {
          ok: false,
          code: 'ACCOUNT_EXISTS',
          error: 'This email or phone number is already linked to an account. Please sign in.',
        },
        { status: 409 }
      );
    }
    console.error('[user-auth/signup:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
