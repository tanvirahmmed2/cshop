import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { normalizePhone } from '@/lib/phone';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const createSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(150),
  phone: z.string().trim().min(5, 'Phone is required.').max(30),
  user_id: z.string().uuid().nullable().optional(),
});

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, Math.floor(Number(searchParams.get('page') || 1)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(searchParams.get('limit') || 20)) || 20));
    const offset = (page - 1) * limit;

    const clauses = [];
    const params = [];
    if (search) {
      params.push(`%${search}%`);
      const i = params.length;
      clauses.push(`(c.name ILIKE $${i} OR c.phone ILIKE $${i} OR COALESCE(u.email,'') ILIKE $${i})`);
    }
    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const [countRes, rowsRes] = await Promise.all([
      query(`SELECT COUNT(*)::int AS total FROM customers c LEFT JOIN users u ON u.id = c.user_id ${whereSql}`, params),
      query(
        `SELECT c.id, c.user_id, c.name, c.phone, c.total_orders, u.full_name AS user_name, u.email AS user_email, c.created_at, c.updated_at
         FROM customers c
         LEFT JOIN users u ON u.id = c.user_id
         ${whereSql}
         ORDER BY c.created_at DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        [...params, limit, offset]
      ),
    ]);
    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({ ok: true, data: rowsRes.rows, meta: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/customers:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('customers.view');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;

    const phone = normalizePhone(d.phone);
    if (!phone || phone.length < 5) return NextResponse.json({ ok: false, error: 'Valid phone is required.' }, { status: 422 });

    let linkedUserId = d.user_id || null;
    if (!linkedUserId) {
      const uRes = await query(
        `SELECT id FROM users WHERE (phone = $1 OR RIGHT(REGEXP_REPLACE(COALESCE(phone, ''), '\\D', '', 'g'), 11) = $1) AND deleted_at IS NULL LIMIT 1`,
        [phone]
      );
      linkedUserId = uRes.rows[0]?.id || null;
    }

    const res = await query(
      `INSERT INTO customers (user_id, name, phone) VALUES ($1, $2, $3) RETURNING id, user_id, name, phone, total_orders, created_at`,
      [linkedUserId, d.name, phone]
    );
    await logAdminActivity({ account: auth.admin, module: 'customers', action: 'create', entityType: 'customers', entityId: res.rows[0].id, request });
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Customer phone or linked user already exists.' }, { status: 409 });
    console.error('[api/admin/customers:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
