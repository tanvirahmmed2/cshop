import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

const optionalPositiveInt = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.coerce.number().int().min(1).nullable()
);

const optionalNonNegativeNum = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.coerce.number().min(0).nullable()
);

const optionalUuid = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.string().uuid('Invalid branch selection.').nullable()
);

const optionalDateTime = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : v),
  z.string().refine((val) => !Number.isNaN(new Date(val).getTime()), 'Invalid date/time.').nullable()
);

const schema = z
  .object({
    code: z
      .string()
      .trim()
      .min(2, 'Voucher code must be at least 2 characters.')
      .max(60, 'Voucher code must be at most 60 characters.')
      .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, and underscores.'),
    title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(160),
    description: z.string().max(10000).optional().nullable(),
    discount_type: z.enum(['percentage', 'fixed', 'free_shipping']).default('percentage'),
    discount_value: z.coerce.number().min(0, 'Discount value cannot be negative.').default(0),
    max_discount_amount: optionalNonNegativeNum.default(null),
    min_order_amount: z.coerce.number().min(0, 'Minimum order cannot be negative.').default(0),
    usage_limit_total: optionalPositiveInt.default(null),
    usage_limit_per_user: z.coerce.number().int().min(1, 'Per-user limit must be at least 1.').default(1),
    channel: z.enum(['all', 'online', 'pos']).default('all'),
    branch_id: optionalUuid.default(null),
    is_first_order_only: z.boolean().default(false),
    is_public: z.boolean().default(true),
    starts_at: optionalDateTime.default(null),
    expires_at: optionalDateTime.default(null),
    is_active: z.boolean().default(true),
  })
  .superRefine((d, ctx) => {
    if (d.discount_type === 'percentage') {
      if (d.discount_value <= 0 || d.discount_value > 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['discount_value'],
          message: 'Percentage discount must be between 0.01 and 100.',
        });
      }
    } else if (d.discount_type === 'fixed' && d.discount_value <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['discount_value'],
        message: 'Fixed discount amount must be greater than 0.',
      });
    }
    if (d.starts_at && d.expires_at && new Date(d.expires_at) <= new Date(d.starts_at)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expires_at'],
        message: 'Expiry date must be after start date.',
      });
    }
  });

export async function GET() {
  try {
    const auth = await requireAdminPermission('vouchers.manage');
    if (!auth.ok) return auth.response;
    const [res, branchesRes] = await Promise.all([
      query(
        `SELECT v.id, v.code, v.title, v.description, v.discount_type, v.discount_value,
                v.max_discount_amount, v.min_order_amount, v.usage_limit_total,
                v.usage_limit_per_user, v.used_count, v.channel, v.branch_id,
                b.name AS branch_name, v.is_first_order_only, v.is_public,
                v.starts_at, v.expires_at, v.is_active, v.created_at
         FROM vouchers v
         LEFT JOIN branches b ON b.id = v.branch_id
         WHERE v.deleted_at IS NULL
         ORDER BY v.created_at DESC`
      ),
      query(
        `SELECT id, code, name
         FROM branches
         WHERE deleted_at IS NULL AND is_active = TRUE
         ORDER BY is_main DESC, name ASC`
      ),
    ]);
    return NextResponse.json({
      ok: true,
      data: res.rows,
      meta: { branches: branchesRes.rows },
    });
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
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid voucher details.' },
        { status: 422 }
      );
    }
    const d = parsed.data;
    const code = d.code.toUpperCase();
    const discountValue = d.discount_type === 'free_shipping' ? 0 : d.discount_value;
    const maxDiscountAmount = d.discount_type === 'percentage' ? d.max_discount_amount : null;
    const description = d.description && d.description.trim() && d.description !== '<p></p>'
      ? d.description.trim()
      : null;
    const startsAt = d.starts_at ? new Date(d.starts_at).toISOString() : new Date().toISOString();
    const expiresAt = d.expires_at ? new Date(d.expires_at).toISOString() : null;

    const res = await query(
      `INSERT INTO vouchers (
         code, title, description, discount_type, discount_value, max_discount_amount,
         min_order_amount, usage_limit_total, usage_limit_per_user, channel, branch_id,
         is_first_order_only, is_public, starts_at, expires_at, is_active,
         created_by, created_by_type
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'admin')
       RETURNING *`,
      [
        code,
        d.title,
        description,
        d.discount_type,
        discountValue,
        maxDiscountAmount,
        d.min_order_amount,
        d.usage_limit_total,
        d.usage_limit_per_user,
        d.channel,
        d.branch_id,
        d.is_first_order_only,
        d.is_public,
        startsAt,
        expiresAt,
        d.is_active,
        auth.admin?.id || null,
      ]
    );

    const created = res.rows[0];
    await logAdminActivity({
      account: auth.admin,
      branchId: created.branch_id,
      module: 'vouchers',
      action: 'create',
      entityType: 'voucher',
      entityId: created.id,
      description: `Created voucher ${created.code}`,
      newValues: { code: created.code, discount_type: created.discount_type, discount_value: created.discount_value },
      request,
    });

    return NextResponse.json({ ok: true, data: created }, { status: 201 });
  } catch (err) {
    if (err?.code === '23505') {
      return NextResponse.json({ ok: false, error: 'Voucher code already exists.' }, { status: 409 });
    }
    if (err?.code === '22P02' || err?.code === '23503') {
      return NextResponse.json({ ok: false, error: 'Invalid branch reference.' }, { status: 400 });
    }
    console.error('[api/admin/vouchers:POST]', err.message);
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
  } catch {
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
