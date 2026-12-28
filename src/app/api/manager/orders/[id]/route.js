import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission, requireManager, logManagerActivity } from '@/lib/middlewares/manager';

const WRITABLE_COLUMNS = ["payment_status","internal_note","tracking_number","courier_name"];

function toSlug(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export async function GET(_request, { params }) {
  try {
    const auth = await requireManagerPermission('orders.view');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    const p = await params;
    const keyVal = p?.id;
    if (!keyVal) return NextResponse.json({ ok: false, error: 'Missing identifier.' }, { status: 400 });
    const clauses = ['id = $1'];
    const vals = [keyVal];
    clauses.push('deleted_at IS NULL');
    vals.push(account.branch_id); clauses.push(`branch_id = $${vals.length}`);
    
    const res = await query(`SELECT id, order_number, branch_id, channel, customer_name_snapshot, customer_phone_snapshot, total_amount, paid_amount, due_amount, payment_status, placed_at FROM orders WHERE ${clauses.join(' AND ')} LIMIT 1`, vals);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid identifier.' }, { status: 400 });
    console.error('[api/manager/orders/[id]/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const auth = await requireManagerPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    if (WRITABLE_COLUMNS.length === 0) return NextResponse.json({ ok: false, error: 'Update not supported.' }, { status: 405 });
    const p = await params;
    const keyVal = p?.id;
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
    const clauses = [`id = $${vals.length}`];
    clauses.push('deleted_at IS NULL');
    vals.push(account.branch_id); clauses.push(`branch_id = $${vals.length}`);
    
    const res = await query(`UPDATE orders SET ${sets.join(', ')} WHERE ${clauses.join(' AND ')} RETURNING id, order_number, branch_id, channel, customer_name_snapshot, customer_phone_snapshot, total_amount, paid_amount, due_amount, payment_status, placed_at`, vals);
    if (!res.rows[0]) return NextResponse.json({ ok: false, error: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: res.rows[0] });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate value already exists.' }, { status: 409 });
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid input format.' }, { status: 400 });
    console.error('[api/manager/orders/[id]/route.js:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const auth = await requireManagerPermission('orders.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    const p = await params;
    const keyVal = p?.id;
    const vals = [keyVal];
    const clauses = ['id = $1'];
    vals.push(account.branch_id); clauses.push(`branch_id = $${vals.length}`);
    
    await query(`UPDATE orders SET deleted_at = NOW() WHERE ${clauses.join(' AND ')} AND deleted_at IS NULL`, vals);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/manager/orders/[id]/route.js:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

