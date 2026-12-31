import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { logUserActivity, requireUser } from '@/lib/middlewares/user';

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const [sessionsRes, loginsRes] = await Promise.all([
      query(
        `SELECT id, device_name, device_type, browser, os, ip_address::text AS ip_address,
                is_two_factor_verified, last_activity_at, expires_at, revoked_at, created_at
         FROM user_sessions
         WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
         ORDER BY last_activity_at DESC NULLS LAST, created_at DESC
         LIMIT 25`,
        [auth.user.id]
      ),
      query(
        `SELECT id, identifier, status, failure_reason, two_factor_used, two_factor_method,
                ip_address::text AS ip_address, device_name, device_type, browser, os,
                country, city, logged_out_at, created_at
         FROM user_login_logs
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 30`,
        [auth.user.id]
      ),
    ]);

    return NextResponse.json({
      ok: true,
      data: {
        sessions: sessionsRes.rows,
        login_logs: loginsRes.rows,
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/security:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const sessionId = new URL(request.url).searchParams.get('session_id');
    if (!sessionId) {
      return NextResponse.json({ ok: false, error: 'Session id is required.' }, { status: 400 });
    }

    const res = await query(
      `UPDATE user_sessions
       SET revoked_at = NOW()
       WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
       RETURNING id`,
      [sessionId, auth.user.id]
    );
    if (res.rowCount === 0) {
      return NextResponse.json({ ok: false, error: 'Active session not found.' }, { status: 404 });
    }

    await logUserActivity({
      account: auth.user,
      module: 'security',
      action: 'revoke_session',
      entityType: 'user_sessions',
      entityId: sessionId,
      request,
    });

    return NextResponse.json({ ok: true, message: 'Session revoked.' });
  } catch (err) {
    if (err?.code === '22P02') {
      return NextResponse.json({ ok: false, error: 'Invalid session id.' }, { status: 400 });
    }
    console.error('[api/user/security:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
