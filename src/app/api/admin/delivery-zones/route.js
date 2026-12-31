import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  district_name: z.string().trim().min(2).max(100),
  delivery_charge: z.coerce.number().min(0, 'Delivery charge cannot be negative.'),
  is_active: z.boolean().optional().default(true),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  district_name: z.string().trim().min(2).max(100).optional(),
  delivery_charge: z.coerce.number().min(0).optional(),
  is_active: z.boolean().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;

    const search = (new URL(request.url).searchParams.get('search') || '').trim();
    const params = [];
    const where = search ? `WHERE district_name ILIKE $1` : '';
    if (search) params.push(`%${search}%`);

    const res = await query(
      `SELECT id, district_name, delivery_charge, is_active, created_at, updated_at
       FROM delivery_zones
       ${where}
       ORDER BY district_name ASC`,
      params
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/delivery-zones:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const res = await query(
      `INSERT INTO delivery_zones (district_name, delivery_charge, is_active)
       VALUES ($1, $2, $3)
       RETURNING id, district_name, delivery_charge, is_active, created_at, updated_at`,
      [d.district_name, d.delivery_charge, d.is_active]
    );
    await logAdminActivity({ account: auth.admin, module: 'delivery-zones', action: 'create', entityType: 'delivery_zones', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, message: 'Delivery zone created.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'District already exists.' }, { status: 409 });
    console.error('[api/admin/delivery-zones:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const sets = ['updated_at = NOW()'];
    const vals = [];
    if (d.district_name !== undefined) { vals.push(d.district_name); sets.push(`district_name = $${vals.length}`); }
    if (d.delivery_charge !== undefined) { vals.push(d.delivery_charge); sets.push(`delivery_charge = $${vals.length}`); }
    if (d.is_active !== undefined) { vals.push(d.is_active); sets.push(`is_active = $${vals.length}`); }
    vals.push(d.id);

    const res = await query(
      `UPDATE delivery_zones SET ${sets.join(', ')} WHERE id = $${vals.length}
       RETURNING id, district_name, delivery_charge, is_active, created_at, updated_at`,
      vals
    );
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Delivery zone not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'delivery-zones', action: 'update', entityType: 'delivery_zones', entityId: d.id, request });
    return NextResponse.json({ ok: true, message: 'Delivery zone updated.', data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'District already exists.' }, { status: 409 });
    console.error('[api/admin/delivery-zones:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'id required.' }, { status: 400 });
    const res = await query(`DELETE FROM delivery_zones WHERE id = $1 RETURNING id`, [id]);
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Delivery zone not found.' }, { status: 404 });
    await logAdminActivity({ account: auth.admin, module: 'delivery-zones', action: 'delete', entityType: 'delivery_zones', entityId: id, request });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/delivery-zones:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
