import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const respondSchema = z.object({
  id: z.string().uuid(),
  response: z.string().trim().min(1).max(5000),
  status: z.enum(['open', 'in_progress', 'escalated', 'resolved', 'closed']).default('resolved'),
});

export async function GET() {
  try {
    const auth = await requireManagerPermission('issues.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });

    const res = await query(
      `SELECT id, issue_number, branch_id, source_panel, reported_by, reported_by_type, title, description,
              priority, status, response, responded_by, responded_by_type, responded_at, resolved_at, created_at
       FROM issues
       WHERE deleted_at IS NULL AND source_panel = 'staff' AND branch_id = $1
       ORDER BY created_at DESC LIMIT 100`,
      [branchId]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/manager/issues/staff:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireManagerPermission('issues.manage');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });

    const body = await request.json().catch(() => null);
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `UPDATE issues
       SET response = $1, status = $2, responded_by = $3, responded_by_type = 'manager', responded_at = NOW(),
           resolved_at = CASE WHEN $2 IN ('resolved','closed') THEN NOW() ELSE resolved_at END, updated_at = NOW()
       WHERE id = $4 AND source_panel = 'staff' AND branch_id = $5 AND deleted_at IS NULL
       RETURNING id, issue_number, title, status, response, responded_by, responded_by_type, responded_at`,
      [d.response, d.status, auth.manager.id, d.id, branchId]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Staff issue not found.' }, { status: 404 });
    await logManagerActivity({ account: auth.manager, module: 'issues', action: 'respond', entityType: 'issues', entityId: d.id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
