import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission, requireAdmin, logAdminActivity } from '@/lib/middlewares/admin';

const WRITABLE_COLUMNS = ["code","name","email","phone","address_line_1","city","state","postal_code","country","is_main","is_warehouse","is_pos_enabled","is_active"];

function toSlug(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('branches.view');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();

    const clauses = [];
    const params = [];
    clauses.push('deleted_at IS NULL');
    
    
    
    if (search) { params.push(`%${search}%`); clauses.push(`(CAST(name AS TEXT) ILIKE $${params.length} OR CAST(code AS TEXT) ILIKE $${params.length} OR CAST(city AS TEXT) ILIKE $${params.length})`); }
    const where = clauses.length > 0 ? clauses.join(' AND ') : 'TRUE';
    const countRes = await query(`SELECT COUNT(*)::int AS total FROM branches WHERE ${where}`, params);
    params.push(limit, offset);
    const rowsRes = await query(
      `SELECT id, code, name, slug, email, phone, address_line_1, city, state, postal_code, country, is_main, is_warehouse, is_pos_enabled, is_active, created_at FROM branches WHERE ${where} ORDER BY is_main DESC, created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      ok: true,
      data: rowsRes.rows,
      meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/branches/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    if (WRITABLE_COLUMNS.length === 0) return NextResponse.json({ ok: false, error: 'Creation not supported.' }, { status: 405 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });

    const data = {};
    for (const col of WRITABLE_COLUMNS) {
      if (body[col] !== undefined && body[col] !== '') data[col] = body[col];
    }
    if (body.name) data.slug = toSlug(body.slug || body.name);
    if (!data.code) data.code = makeCode('BR');
    
    
    
    

    const keys = Object.keys(data);
    if (keys.length === 0) return NextResponse.json({ ok: false, error: 'No valid fields provided.' }, { status: 400 });
    const placeholders = keys.map((_, i) => `$${i + 1}`);
    const values = keys.map((k) => data[k]);
    const res = await query(
      `INSERT INTO branches (${keys.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING id, code, name, slug, email, phone, address_line_1, city, state, postal_code, country, is_main, is_warehouse, is_pos_enabled, is_active, created_at`,
      values
    );
    return NextResponse.json({ ok: true, message: 'Created successfully.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate value already exists.' }, { status: 409 });
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Referenced record does not exist.' }, { status: 400 });
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid input format.' }, { status: 400 });
    console.error('[api/admin/branches/route.js:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('branches.manage');
    if (!auth.ok) return auth.response;
    const account = auth.admin;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Record id is required.' }, { status: 400 });
    const vals = [id];
    const clauses = ['id = $1'];
    
    
    await query(`UPDATE branches SET deleted_at = NOW() WHERE ${clauses.join(' AND ')} AND deleted_at IS NULL`, vals);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/admin/branches/route.js:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

