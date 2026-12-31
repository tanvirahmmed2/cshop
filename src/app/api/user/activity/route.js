import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

export async function GET(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const mod = (searchParams.get('module') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = ['user_id = $1'];
    const params = [auth.user.id];

    if (mod) {
      params.push(mod);
      clauses.push(`module = $${params.length}`);
    }

    const whereSql = clauses.join(' AND ');

    const [countRes, rowsRes, modulesRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM user_activity_logs WHERE ${whereSql}`, params),
      query(
        `SELECT id, module, action, entity_type, entity_id, description,
                ip_address::text AS ip_address, created_at
         FROM user_activity_logs
         WHERE ${whereSql}
         ORDER BY created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
      query(
        `SELECT DISTINCT module FROM user_activity_logs WHERE user_id = $1 AND module IS NOT NULL ORDER BY module ASC`,
        [auth.user.id]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
        modules: modulesRes.rows.map((r) => r.module),
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/activity:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
