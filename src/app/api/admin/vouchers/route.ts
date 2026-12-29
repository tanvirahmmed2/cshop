import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';

const schema = z.object({
  code: z.string().trim().min(2).max(60),
  title: z.string().trim().min(2).max(160),
  discount_type: z.enum(['percentage', 'fixed', 'free_shipping']).default('fixed'),
  discount_value: z.coerce.number().min(0),
  min_order_amount: z.coerce.number().min(0).default(0),
  is_active: z.boolean().default(true),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('vouchers.manage');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT id, code, title, description, discount_type, discount_value, max_discount_amount, min_order_amount, is_active, created_at FROM vouchers WHERE deleted_at IS NULL ORDER BY created_at DESC`);
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('vouchers.manage');
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = schema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message }, { status: 422 });
    const d = parsed.data;
    const res = await query(
      `INSERT INTO vouchers (code, title, discount_type, discount_value, min_order_amount, is_active)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [d.code.toUpperCase(), d.title, d.discount_type, d.discount_value, d.min_order_amount, d.is_active]
    );
    return NextResponse.json({ ok: true, data: res.rows[0] }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') return NextResponse.json({ ok: false, error: 'Voucher code already exists.' }, { status: 409 });
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireAdminPermission('vouchers.manage');
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Voucher id required.' }, { status: 400 });
    await query(`UPDATE vouchers SET deleted_at = NOW(), is_active = FALSE WHERE id = $1`, [id]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch { return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 }); }
}
