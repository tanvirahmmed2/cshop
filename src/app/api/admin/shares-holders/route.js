import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const createSchema = z.object({
  full_name: z.string().trim().min(2).max(150),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  national_id: z.string().trim().max(50).optional().or(z.literal('')),
  address: z.string().trim().max(1000).optional().or(z.literal('')),
  ownership_percentage: z.coerce.number().min(0).max(100).default(0),
  notes: z.string().trim().max(1000).optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, shareholder_code, full_name, email, phone, national_id, total_shares, ownership_percentage,
              total_invested, total_withdrawn, total_profit_earned, total_loss_allocated, current_equity_balance,
              joined_date, status, notes, created_at
       FROM shareholders WHERE deleted_at IS NULL ORDER BY created_at DESC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/shares-holders:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO shareholders (shareholder_code, full_name, email, phone, national_id, address, ownership_percentage, notes, status, created_by, created_by_type)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9,'admin')
       RETURNING id, shareholder_code, full_name, email, phone, ownership_percentage, status, created_at`,
      [makeCode('SH'), d.full_name, d.email || null, d.phone || null, d.national_id || null, d.address || null, d.ownership_percentage, d.notes || null, auth.admin.id]
    );
    await logAdminActivity({ account: auth.admin, module: 'shares-holders', action: 'create', entityType: 'shareholders', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Shareholder already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('shares.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });
    await query(`UPDATE shareholders SET deleted_at = NOW(), status = 'inactive' WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
