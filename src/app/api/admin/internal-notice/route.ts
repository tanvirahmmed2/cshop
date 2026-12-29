import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const schema = z.object({
  title: z.string().trim().min(2).max(200),
  content: z.string().trim().min(2).max(10000),
  target_audience: z.enum(['all', 'admin', 'manager', 'staff', 'managers_and_staff']).default('all'),
  target_branch_id: z.string().uuid().nullable().optional(),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  is_pinned: z.boolean().default(false),
  expires_at: z.string().nullable().optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const clauses = ['n.deleted_at IS NULL'];
    const params = [];
    if (search) { params.push(`%${search}%`); clauses.push(`(n.title ILIKE $${params.length} OR n.content ILIKE $${params.length})`); }
    const [rowsRes, branchesRes] = await Promise.all([
      query(
        `SELECT n.id, n.title, n.content, n.target_audience, n.target_branch_id, b.name AS branch_name,
                n.priority, n.is_pinned, n.expires_at, n.created_at, n.updated_at
         FROM internal_notices n
         LEFT JOIN branches b ON b.id = n.target_branch_id
         WHERE ${clauses.join(' AND ')}
         ORDER BY n.is_pinned DESC, n.created_at DESC`,
        params
      ),
      query(`SELECT id, name FROM branches WHERE deleted_at IS NULL ORDER BY name ASC`),
    ]);
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { branches: branchesRes.rows } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/internal-notice:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO internal_notices (title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, created_by, created_by_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7::timestamptz,$8,'admin')
       RETURNING id, title, content, target_audience, target_branch_id, priority, is_pinned, expires_at, created_at`,
      [d.title, d.content, d.target_audience, d.target_branch_id || null, d.priority, d.is_pinned, d.expires_at || null, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'internal-notice', action: 'create', entityType: 'internal_notices', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Internal notice created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    console.error('[api/admin/internal-notice:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('notices.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Notice id required.' }, { status: 400 });
    await query(`UPDATE internal_notices SET deleted_at = NOW() WHERE id = $1 AND deleted_at IS NULL`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/internal-notice:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
