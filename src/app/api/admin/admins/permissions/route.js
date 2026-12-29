import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  module: z.string().trim().min(2).max(60),
  action: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(150),
  description: z.string().trim().max(500).optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT id, module, action, code, name, description, created_at FROM permissions ORDER BY module ASC, code ASC`);
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/admins/permissions:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const mod = d.module.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const act = d.action.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const code = `${mod}.${act}`;

    const res = await query(
      `INSERT INTO permissions (module, action, code, name, description)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, module, action, code, name, description, created_at`,
      [mod, act, code, d.name, d.description || null]
    );
    await logAdminActivity({ account: auth.admin, module: 'admins', action: 'create_permission', entityType: 'permissions', entityId: res.rows[0].id, description: `Created permission ${code}`, request });
    return NextResponse.json({ ok: true, message: 'Permission created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Permission code already exists.' }, { status: 409 });
    console.error('[api/admin/admins/permissions:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('roles.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Permission id required.' }, { status: 400 });
    await query(`DELETE FROM permissions WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/admins/permissions:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
