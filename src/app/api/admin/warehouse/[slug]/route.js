import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';

const WRITABLE_COLUMNS = [];

function toSlug(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function GET(_request, { params }) {
  try {
    const auth = await requireAdminPermission('inventory.view');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const p = await params;
    const keyVal = p?.slug;
    if (!keyVal) return NextResponse.json({ ok: false, error: 'Missing identifier.' }, { status: 400 });
    const clauses = ['slug = $1'];
    const vals = [keyVal];
    
    
    
    const res = await query(`SELECT id, branch_id, variant_id, quantity, reserved_quantity, available_quantity, low_stock_threshold, updated_at FROM product_variant_stocks WHERE ${clauses.join(' AND ')} LIMIT 1`, vals);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid identifier.' }, { status: 400 });
    console.error('[api/admin/warehouse/[slug]/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireAdminPermission('inventory.manage');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    if (WRITABLE_COLUMNS.length === 0) return NextResponse.json({ ok: false, error: 'Update not supported.' }, { status: 405 });
    const p = await params;
    const keyVal = p?.slug;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });
    const sets = [];
    const vals = [];
    for (const col of WRITABLE_COLUMNS) {
      if (body[col] !== undefined) {
        vals.push(body[col] === '' ? null : body[col]);
        sets.push(`${col} = $${vals.length}`);
      }
    }
    
    if (sets.length === 0) return NextResponse.json({ ok: false, error: 'No fields to update.' }, { status: 400 });
    vals.push(keyVal);
    const clauses = [`slug = $${vals.length}`];
    
    
    
    const res = await query(`UPDATE product_variant_stocks SET ${sets.join(', ')} WHERE ${clauses.join(' AND ')} RETURNING id, branch_id, variant_id, quantity, reserved_quantity, available_quantity, low_stock_threshold, updated_at`, vals);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate value already exists.' }, { status: 409 });
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid input format.' }, { status: 400 });
    console.error('[api/admin/warehouse/[slug]/route.js:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireAdminPermission('inventory.manage');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const p = await params;
    const keyVal = p?.slug;
    const vals = [keyVal];
    const clauses = ['slug = $1'];
    
    
    await query(`DELETE FROM product_variant_stocks WHERE ${clauses.join(' AND ')}`, vals);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/warehouse/[slug]/route.js:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

