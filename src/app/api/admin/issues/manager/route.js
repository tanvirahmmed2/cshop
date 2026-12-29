import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const respondSchema = z.object({
  id: z.string().uuid(),
  response: z.string().trim().min(1, 'Response text is required.').max(5000),
  status: z.enum(['open', 'in_progress', 'escalated', 'resolved', 'closed']).default('resolved'),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('issues.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || '').trim();
    const branchId = (searchParams.get('branch_id') || '').trim();
    const clauses = ["i.deleted_at IS NULL", "i.source_panel = 'manager'"];
    const params = [];
    if (status) { params.push(status); clauses.push(`i.status = $${params.length}`); }
    if (branchId) { params.push(branchId); clauses.push(`i.branch_id = $${params.length}`); }

    const res = await query(
      `SELECT i.id, i.issue_number, i.branch_id, b.name AS branch_name, i.source_panel,
              i.reported_by, i.reported_by_type, i.title, i.description, i.priority, i.status,
              i.response, i.responded_by, i.responded_by_type, i.responded_at, i.resolved_at, i.created_at
       FROM issues i
       LEFT JOIN branches b ON b.id = i.branch_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY i.created_at DESC
       LIMIT 100`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/issues/manager:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('issues.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE issues
       SET response = $1, status = $2, responded_by = $3, responded_by_type = 'admin', responded_at = NOW(),
           resolved_at = CASE WHEN $2 IN ('resolved','closed') THEN NOW() ELSE resolved_at END, updated_at = NOW()
       WHERE id = $4 AND source_panel = 'manager' AND deleted_at IS NULL
       RETURNING id, issue_number, title, status, response, responded_by, responded_by_type, responded_at`,
      [d.response, d.status, auth.admin.id, d.id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Manager issue not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'issues', action: 'respond', entityType: 'issues', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Response saved.', data: res.rows[0] });
  } catch (err) {
    console.error('[api/admin/issues/manager:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
