import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { hashUserToken } from '@/lib/middlewares/user';

export async function GET(_request, { params }) {
  try {
    const { token } = await params;
    if (!token || token.length < 16) return NextResponse.json({ ok: false, error: 'Invalid token.' }, { status: 400 });
    const tokRes = await query(
      `SELECT id, account_id FROM auth_tokens
       WHERE account_type = 'user' AND token_hash = $1 AND token_type IN ('email_verify', 'invite')
         AND used_at IS NULL AND expires_at > NOW() LIMIT 1`,
      [hashUserToken(token)]
    );
    const tok = tokRes.rows[0];
    if (!tok) return NextResponse.json({ ok: false, error: 'Token is invalid or expired.' }, { status: 400 });
    await query(
      `UPDATE users SET is_verified = TRUE, email_verified_at = COALESCE(email_verified_at, NOW()), is_active = TRUE WHERE id = $1`,
      [tok.account_id]
    );
    await query(`UPDATE auth_tokens SET used_at = NOW() WHERE id = $1`, [tok.id]);
    return NextResponse.json({ ok: true, data: { verified: true, message: 'Email verified successfully.' } });
  } catch (err) {
    console.error('[user-auth/verify:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
