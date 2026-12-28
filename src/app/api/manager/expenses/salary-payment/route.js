import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireManagerPermission, requireManager, logManagerActivity } from '@/lib/middlewares/manager';

const WRITABLE_COLUMNS = ["expense_group","category_name","title","description","amount","expense_date"];

function toSlug(value) {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();

    const clauses = [];
    const params = [];
    clauses.push('deleted_at IS NULL');
    clauses.push("expense_group = 'salary_payment'");
    params.push(account.branch_id); clauses.push(`branch_id = $${params.length}`);
    
    if (search) { params.push(`%${search}%`); clauses.push(`(CAST(expense_number AS TEXT) ILIKE $${params.length} OR CAST(title AS TEXT) ILIKE $${params.length} OR CAST(category_name AS TEXT) ILIKE $${params.length})`); }
    const where = clauses.length > 0 ? clauses.join(' AND ') : 'TRUE';
    const countRes = await query(`SELECT COUNT(*)::int AS total FROM expenses WHERE ${where}`, params);
    params.push(limit, offset);
    const rowsRes = await query(
      `SELECT id, expense_number, branch_id, expense_group, category_name, title, amount, expense_date, status, created_at FROM expenses WHERE ${where} ORDER BY expense_date DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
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
    console.error('[api/manager/expenses/salary-payment/route.js:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    if (WRITABLE_COLUMNS.length === 0) return NextResponse.json({ ok: false, error: 'Creation not supported.' }, { status: 405 });
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return NextResponse.json({ ok: false, error: 'Invalid JSON body.' }, { status: 400 });

    const data = {};
    for (const col of WRITABLE_COLUMNS) {
      if (body[col] !== undefined && body[col] !== '') data[col] = body[col];
    }
    
    if (!data.expense_number) data.expense_number = makeCode('EXP');
    
    
    data.branch_id = account.branch_id;
    

    const keys = Object.keys(data);
    if (keys.length === 0) return NextResponse.json({ ok: false, error: 'No valid fields provided.' }, { status: 400 });
    const placeholders = keys.map((_, i) => `$${i + 1}`);
    const values = keys.map((k) => data[k]);
    const res = await query(
      `INSERT INTO expenses (${keys.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING id, expense_number, branch_id, expense_group, category_name, title, amount, expense_date, status, created_at`,
      values
    );
    return NextResponse.json({ ok: true, message: 'Created successfully.', data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Duplicate value already exists.' }, { status: 409 });
    if (err?.code === '23503') return NextResponse.json({ ok: false, error: 'Referenced record does not exist.' }, { status: 400 });
    if (err?.code === '22P02') return NextResponse.json({ ok: false, error: 'Invalid input format.' }, { status: 400 });
    console.error('[api/manager/expenses/salary-payment/route.js:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireManagerPermission('expenses.manage');
    if (!auth.ok) return auth.response;
    const account = auth.manager;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Record id is required.' }, { status: 400 });
    const vals = [id];
    const clauses = ['id = $1'];
    vals.push(account.branch_id); clauses.push(`branch_id = $${vals.length}`);
    
    await query(`UPDATE expenses SET deleted_at = NOW() WHERE ${clauses.join(' AND ')} AND deleted_at IS NULL`, vals);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/manager/expenses/salary-payment/route.js:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

