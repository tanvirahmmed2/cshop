import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('logs.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const panel = (searchParams.get('panel') || 'all').toLowerCase();
    const status = (searchParams.get('status') || '').trim().toLowerCase();
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;

    const baseUnion = `
      SELECT ll.id, 'admin' AS actor_panel, ll.admin_id AS actor_id, a.full_name AS actor_name,
             ll.identifier, ll.status, ll.failure_reason, ll.ip_address::text AS ip_address, ll.user_agent, ll.created_at
      FROM admin_login_logs ll
      LEFT JOIN admins a ON a.id = ll.admin_id
      UNION ALL
      SELECT ll.id, 'manager' AS actor_panel, ll.manager_id AS actor_id, m.full_name AS actor_name,
             ll.identifier, ll.status, ll.failure_reason, ll.ip_address::text AS ip_address, ll.user_agent, ll.created_at
      FROM manager_login_logs ll
      LEFT JOIN managers m ON m.id = ll.manager_id
      UNION ALL
      SELECT ll.id, 'staff' AS actor_panel, ll.staff_id AS actor_id, s.full_name AS actor_name,
             ll.identifier, ll.status, ll.failure_reason, ll.ip_address::text AS ip_address, ll.user_agent, ll.created_at
      FROM staff_login_logs ll
      LEFT JOIN staff s ON s.id = ll.staff_id
    `;

    const clauses = [];
    const params = [];

    if (panel === 'admin' || panel === 'manager' || panel === 'staff') {
      params.push(panel);
      clauses.push(`l.actor_panel = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`l.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(COALESCE(l.actor_name,'') ILIKE $${i} OR l.identifier ILIKE $${i} OR COALESCE(l.ip_address,'') ILIKE $${i} OR COALESCE(l.failure_reason,'') ILIKE $${i})`);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRes = await query(`SELECT COUNT(*)::int AS total FROM (${baseUnion}) l ${whereSql}`, params);

    const dataParams = [...params, limit, offset];
    const rowsRes = await query(
      `SELECT l.id, l.actor_panel, l.actor_id, l.actor_name, l.identifier, l.status,
              l.failure_reason, l.ip_address, l.user_agent, l.created_at
       FROM (${baseUnion}) l
       ${whereSql}
       ORDER BY l.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/login-logs:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
