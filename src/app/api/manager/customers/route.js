import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logManagerActivity, requireManagerPermission } from '@/lib/middlewares/manager';

const createSchema = z.object({
  name: z.string().trim().min(1).max(150),
  phone: z.string().trim().min(5).max(30),
});

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const branchId = auth.manager.branch_id;
    if (!branchId) return NextResponse.json({ ok: false, error: 'Manager branch is required.' }, { status: 403 });
    const search = (new URL(request.url).searchParams.get('search') || '').trim();
    const page = Math.max(1, Math.floor(Number(new URL(request.url).searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(new URL(request.url).searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(c.name ILIKE $${params.length} OR c.phone ILIKE $${params.length})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM customers c ${whereSql}`, params),
      query(
        `SELECT c.id, c.user_id, c.name, c.phone, c.total_orders, c.created_at
         FROM customers c ${whereSql} ORDER BY c.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireManagerPermission('customers.view');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const phone = normalizePhone(d.phone);
    if (!phone || phone.length < 5) return NextResponse.json({ ok: false, error: 'Valid phone is required.' }, { status: 422 });
    const uRes = await query(
      `SELECT id FROM users WHERE (phone = $1 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $1) AND deleted_at IS NULL LIMIT 1`,
      [phone]
    );
    const res = await query(
      `INSERT INTO customers (user_id, name, phone) VALUES ($1,$2,$3) RETURNING id, user_id, name, phone, total_orders, created_at`,
      [uRes.rows[0]?.id || null, d.name, phone]
    );
    await logManagerActivity({ account: auth.manager, module: 'customers', action: 'create', entityType: 'customers', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Customer phone already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
