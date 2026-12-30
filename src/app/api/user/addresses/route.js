import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';
import { normalizePhone } from '@/lib/phone';

const addressSchema = z.object({
  label: z.string().trim().min(1).max(60).default('Home'),
  recipient_name: z.string().trim().min(2).max(150),
  phone: z.string().trim().min(6).max(30),
  address_line_1: z.string().trim().min(3).max(255),
  address_line_2: z.string().trim().max(255).optional().or(z.literal('')),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100).optional().or(z.literal('')),
  postal_code: z.string().trim().max(30).optional().or(z.literal('')),
  country: z.string().trim().max(100).default('Bangladesh'),
  is_default_shipping: z.boolean().optional().default(false),
  is_default_billing: z.boolean().optional().default(false),
});

const patchSchema = addressSchema.partial().extend({
  id: z.string().uuid(),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const res = await query(
      `SELECT id, label, recipient_name, phone, address_line_1, address_line_2,
              city, state, postal_code, country, is_default_shipping, is_default_billing,
              created_at, updated_at
       FROM user_addresses
       WHERE user_id = $1
       ORDER BY is_default_shipping DESC, updated_at DESC`,
      [auth.user.id]
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/addresses:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = addressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;

    const created = await withTransaction(async (client) => {
      const countRes = await client.query(`SELECT COUNT(*)::int AS cnt FROM user_addresses WHERE user_id = $1`, [auth.user.id]);
      const isFirst = Number(countRes.rows[0]?.cnt || 0) === 0;
      const setShip = isFirst || Boolean(d.is_default_shipping);
      const setBill = isFirst || Boolean(d.is_default_billing);

      if (setShip) {
        await client.query(`UPDATE user_addresses SET is_default_shipping = FALSE WHERE user_id = $1`, [auth.user.id]);
      }
      if (setBill) {
        await client.query(`UPDATE user_addresses SET is_default_billing = FALSE WHERE user_id = $1`, [auth.user.id]);
      }

      const res = await client.query(
        `INSERT INTO user_addresses
           (user_id, label, recipient_name, phone, address_line_1, address_line_2,
            city, state, postal_code, country, is_default_shipping, is_default_billing)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          auth.user.id, d.label, d.recipient_name, normalizePhone(d.phone) || d.phone, d.address_line_1,
          d.address_line_2 || null, d.city, d.state || null, d.postal_code || null,
          d.country || 'Bangladesh', setShip, setBill,
        ]
      );
      return res.rows[0];
    });

    return NextResponse.json({ ok: true, message: 'Address saved.', data: created }, { status: 201 });
  } catch (err) {
    console.error('[api/user/addresses:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    }
    const d = parsed.data;

    const updated = await withTransaction(async (client) => {
      const ex = await client.query(`SELECT id FROM user_addresses WHERE id = $1 AND user_id = $2 LIMIT 1`, [d.id, auth.user.id]);
      if (!ex.rows[0]) return null;

      if (d.is_default_shipping) {
        await client.query(`UPDATE user_addresses SET is_default_shipping = FALSE WHERE user_id = $1`, [auth.user.id]);
      }
      if (d.is_default_billing) {
        await client.query(`UPDATE user_addresses SET is_default_billing = FALSE WHERE user_id = $1`, [auth.user.id]);
      }

      const sets = ['updated_at = NOW()'];
      const vals = [];
      for (const field of ['label', 'recipient_name', 'phone', 'address_line_1', 'address_line_2', 'city', 'state', 'postal_code', 'country', 'is_default_shipping', 'is_default_billing']) {
        if (d[field] !== undefined) {
          const val = field === 'phone'
            ? (normalizePhone(d[field]) || d[field])
            : (field === 'address_line_2' || field === 'state' || field === 'postal_code' ? (d[field] || null) : d[field]);
          vals.push(val);
          sets.push(`${field} = $${vals.length}`);
        }
      }
      vals.push(d.id, auth.user.id);
      const res = await client.query(
        `UPDATE user_addresses SET ${sets.join(', ')} WHERE id = $${vals.length - 1} AND user_id = $${vals.length} RETURNING *`,
        vals
      );
      return res.rows[0];
    });

    if (!updated) return NextResponse.json({ ok: false, error: 'Address not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, message: 'Address updated.', data: updated });
  } catch (err) {
    console.error('[api/user/addresses:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const id = new URL(request.url).searchParams.get('id');
    if (!id) return NextResponse.json({ ok: false, error: 'Address id required.' }, { status: 400 });
    const res = await query(`DELETE FROM user_addresses WHERE id = $1 AND user_id = $2 RETURNING id`, [id, auth.user.id]);
    if (res.rowCount === 0) return NextResponse.json({ ok: false, error: 'Address not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/user/addresses:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
