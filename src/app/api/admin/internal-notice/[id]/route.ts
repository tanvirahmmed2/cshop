import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const patchSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  content: z.string().trim().min(2).max(20000).optional(),
  target_audience: z.enum(['all', 'admin', 'manager', 'staff', 'managers_and_staff']).optional(),
  target_branch_id: z.string().uuid().nullable().optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional(),
  is_pinned: z.boolean().optional(),
  expires_at: z.string().nullable().optional(),
});

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const res = await query(
      `SELECT n.id, n.title, n.content, n.target_audience, n.target_branch_id, b.name AS target_branch_name,
              n.priority, n.is_pinned, n.expires_at, n.created_at, n.updated_at
       FROM internal_notices n LEFT JOIN branches b ON b.id = n.target_branch_id
       WHERE n.id = $1 AND n.deleted_at IS NULL LIMIT 1`,
      [id]
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Internal notice not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const sets = [];
    const vals = [];
    for (const [k, v] of Object.entries(parsed.data)) {
      if (v !== undefined) { vals.push(v); sets.push(`${k} = $${vals.length}`); }
    }
    if (!sets.length) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    sets.push('updated_at = NOW()');
    vals.push(id);
    const res = await query(
      `UPDATE internal_notices SET ${sets.join(', ')} WHERE id = $${vals.length} AND deleted_at IS NULL
       RETURNING id, title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, updated_at`,
      vals
    );
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Internal notice not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'internal-notice', action: 'update', entityType: 'internal_notices', entityId: id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('content.manage');
    if (!auth.ok) return auth.response;
    const { id } = await params;
    await query(`UPDATE internal_notices SET deleted_at = NOW() WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
