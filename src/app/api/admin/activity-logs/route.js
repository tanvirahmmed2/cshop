import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('logs.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const panel = (searchParams.get('panel') || 'all').toLowerCase();
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const moduleFilter = (searchParams.get('module') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 25)) || 25));
    const offset = (page - 1) * limit;

    const baseUnion = `
      SELECT id, 'admin' AS actor_panel, admin_id AS actor_id, actor_name, branch_id,
             module, action, entity_type, entity_id, description, ip_address::text AS ip_address, created_at
      FROM admin_activity_logs
      UNION ALL
      SELECT id, 'manager' AS actor_panel, manager_id AS actor_id, actor_name, branch_id,
             module, action, entity_type, entity_id, description, ip_address::text AS ip_address, created_at
      FROM manager_activity_logs
      UNION ALL
      SELECT id, 'staff' AS actor_panel, staff_id AS actor_id, actor_name, branch_id,
             module, action, entity_type, entity_id, description, ip_address::text AS ip_address, created_at
      FROM staff_activity_logs
    `;

    const clauses = [];
    const params = [];

    if (panel === 'admin' || panel === 'manager' || panel === 'staff') {
      params.push(panel);
      clauses.push(`l.actor_panel = $${params.length}`);
    }
    if (moduleFilter) {
      params.push(moduleFilter);
      clauses.push(`l.module = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(COALESCE(l.actor_name,'') ILIKE $${i} OR l.module ILIKE $${i} OR l.action ILIKE $${i} OR COALESCE(l.description,'') ILIKE $${i} OR COALESCE(l.entity_type,'') ILIKE $${i})`);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const countRes = await query(`SELECT COUNT(*)::int AS total FROM (${baseUnion}) l ${whereSql}`, params);

    const dataParams = [...params, limit, offset];
    const rowsRes = await query(
      `SELECT l.id, l.actor_panel, l.actor_id, l.actor_name, l.branch_id, b.name AS branch_name,
              l.module, l.action, l.entity_type, l.entity_id, l.description, l.ip_address, l.created_at
       FROM (${baseUnion}) l
       LEFT JOIN branches b ON b.id = l.branch_id
       ${whereSql}
       ORDER BY l.created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    const modulesRes = await query(`SELECT DISTINCT module FROM (${baseUnion}) m ORDER BY module ASC`);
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
    console.error('[api/admin/activity-logs:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
