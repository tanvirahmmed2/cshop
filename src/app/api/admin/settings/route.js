import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const upsertSchema = z.object({
  branch_id: z.string().uuid().nullable().optional(),
  setting_group: z.string().trim().min(1).max(60).default('general'),
  setting_key: z.string().trim().min(1).max(120),
  setting_value: z.any(),
  is_public: z.boolean().default(false),
  description: z.string().trim().max(500).optional().or(z.literal('')),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('settings.manage');
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const group = (searchParams.get('group') || '').trim();
    const branchId = (searchParams.get('branch_id') || '').trim();
    const clauses = [];
    const params = [];
    if (group) { params.push(group); clauses.push(`s.setting_group = $${params.length}`); }
    if (branchId) { params.push(branchId); clauses.push(`s.branch_id = $${params.length}`); }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await query(
      `SELECT s.id, s.branch_id, b.name AS branch_name, s.setting_group, s.setting_key, s.setting_value,
              s.is_public, s.description, s.updated_at
       FROM settings s LEFT JOIN branches b ON b.id = s.branch_id
       ${whereSql}
       ORDER BY s.setting_group ASC, s.setting_key ASC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/settings:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('settings.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const existing = await query(
      `SELECT id FROM settings WHERE setting_key = $1 AND ((branch_id IS NULL AND $2::uuid IS NULL) OR branch_id = $2::uuid) LIMIT 1`,
      [d.setting_key, d.branch_id || null]
    );
    let row;
    if (existing.rows[0]) {
      const uRes = await query(
        `UPDATE settings SET setting_group = $1, setting_value = $2::jsonb, is_public = $3, description = $4, updated_by = $5, updated_at = NOW()
         WHERE id = $6 RETURNING *`,
        [d.setting_group, JSON.stringify(d.setting_value ?? {}), d.is_public, d.description || null, auth.admin.id, existing.rows[0].id]
      );
      row = uRes.rows[0];
    } else {
      const iRes = await query(
        `INSERT INTO settings (branch_id, setting_group, setting_key, setting_value, is_public, description, updated_by)
         VALUES ($1,$2,$3,$4::jsonb,$5,$6,$7) RETURNING *`,
        [d.branch_id || null, d.setting_group, d.setting_key, JSON.stringify(d.setting_value ?? {}), d.is_public, d.description || null, auth.admin.id]
      );
      row = iRes.rows[0];
    }
    await logAdminActivity({ account: auth.admin, branchId: d.branch_id || null, module: 'settings', action: 'upsert', entityType: 'settings', entityId: row.id, request });
    return NextResponse.json({ ok: true, data: row });
  } catch (err) {
    console.error('[api/admin/settings:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
