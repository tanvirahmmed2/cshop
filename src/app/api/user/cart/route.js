import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { requireUser } from '@/lib/middlewares/user';

const upsertSchema = z.object({
  variant_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).default(1),
});

const patchSchema = z.object({
  variant_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(0),
});

export async function GET() {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const res = await query(
      `SELECT ci.id, ci.product_id, ci.variant_id, ci.quantity,
              p.name, p.slug,
              pv.name AS variant_name, pv.selling_price, pv.discount, pv.discount_type,
              pv.is_active AS variant_active, pv.deleted_at AS variant_deleted_at,
              p.status AS product_status, p.deleted_at AS product_deleted_at,
              (SELECT COUNT(*)::int FROM product_variants pv_c WHERE pv_c.product_id = p.id AND pv_c.deleted_at IS NULL AND pv_c.is_active = TRUE) AS variant_count,
              GREATEST(ROUND(pv.selling_price - CASE WHEN pv.discount_type = 'percentage' THEN (pv.selling_price * LEAST(pv.discount, 100)) / 100.0 ELSE LEAST(pv.discount, pv.selling_price) END, 2), 0)::numeric AS price,
              CASE WHEN pv.discount > 0 THEN pv.selling_price::numeric ELSE NULL END AS compare_at_price,
              COALESCE((SELECT SUM(s.quantity - s.reserved_quantity) FROM product_variant_stocks s WHERE s.variant_id = pv.id), 0)::int AS available_stock,
              (SELECT img.image_url FROM product_variant_images img WHERE img.variant_id = pv.id OR img.product_id = p.id ORDER BY (CASE WHEN img.variant_id = pv.id THEN 0 ELSE 1 END), img.is_primary DESC, img.sort_order ASC LIMIT 1) AS image_url
       FROM cart_items ci
       INNER JOIN products p ON p.id = ci.product_id
       INNER JOIN product_variants pv ON pv.id = ci.variant_id
       WHERE ci.user_id = $1
       ORDER BY ci.created_at ASC`,
      [auth.user.id]
    );

    const valid = [];
    const removed = [];
    for (const row of res.rows) {
      const dead = row.variant_deleted_at || row.product_deleted_at || !row.variant_active || row.product_status !== 'active';
      const stock = Number(row.available_stock || 0);
      if (dead || stock <= 0) {
        await query(`DELETE FROM cart_items WHERE id = $1`, [row.id]);
        removed.push(row.name);
        continue;
      }
      let qty = Number(row.quantity || 1);
      if (qty > stock) {
        qty = stock;
        await query(`UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE id = $2`, [qty, row.id]);
      }
      valid.push({
        key: row.variant_id,
        id: row.id,
        product_id: row.product_id,
        variant_id: row.variant_id,
        slug: row.slug,
        name: row.name,
        variant_name: row.variant_count > 1 ? row.variant_name : '',
        variant_count: Number(row.variant_count || 1),
        image_url: row.image_url || '',
        price: Number(row.price || 0),
        compare_at_price: row.compare_at_price ? Number(row.compare_at_price) : null,
        available_stock: stock,
        quantity: qty,
      });
    }

    return NextResponse.json({ ok: true, data: valid, meta: { removed_out_of_stock: removed } });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/user/cart:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    const { variant_id, quantity } = parsed.data;

    const saved = await withTransaction(async (client) => {
      const vRes = await client.query(
        `SELECT pv.id, pv.product_id, pv.name AS variant_name, p.name AS product_name,
                COALESCE((SELECT SUM(s.quantity - s.reserved_quantity) FROM product_variant_stocks s WHERE s.variant_id = pv.id), 0)::int AS available_stock
         FROM product_variants pv
         INNER JOIN products p ON p.id = pv.product_id
         WHERE pv.id = $1 AND pv.deleted_at IS NULL AND pv.is_active = TRUE AND p.deleted_at IS NULL AND p.status = 'active'
         LIMIT 1`,
        [variant_id]
      );
      const v = vRes.rows[0];
      if (!v) {
        const err = new Error('Product variant is unavailable.');
        err.status = 404;
        throw err;
      }
      const stock = Number(v.available_stock || 0);
      if (stock <= 0) {
        const err = new Error(`"${v.product_name}" is currently out of stock.`);
        err.status = 409;
        err.code = 'OUT_OF_STOCK';
        throw err;
      }

      const exRes = await client.query(
        `SELECT id, quantity FROM cart_items WHERE user_id = $1 AND variant_id = $2 FOR UPDATE`,
        [auth.user.id, variant_id]
      );
      const nextQty = (exRes.rows[0] ? Number(exRes.rows[0].quantity) : 0) + quantity;
      if (nextQty > stock) {
        const err = new Error(`Only ${stock} item(s) available for "${v.product_name}".`);
        err.status = 409;
        err.code = 'INSUFFICIENT_STOCK';
        throw err;
      }

      const upRes = await client.query(
        `INSERT INTO cart_items (user_id, product_id, variant_id, quantity)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (user_id, variant_id) DO UPDATE SET quantity = $4, updated_at = NOW()
         RETURNING id, product_id, variant_id, quantity`,
        [auth.user.id, v.product_id, variant_id, nextQty]
      );
      return { ...upRes.rows[0], available_stock: stock };
    });

    return NextResponse.json({ ok: true, data: saved });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/user/cart:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Validation failed.' }, { status: 422 });
    const { variant_id, quantity } = parsed.data;

    if (quantity <= 0) {
      await query(`DELETE FROM cart_items WHERE user_id = $1 AND variant_id = $2`, [auth.user.id, variant_id]);
      return NextResponse.json({ ok: true, data: { deleted: true, variant_id } });
    }

    const stRes = await query(
      `SELECT COALESCE(SUM(quantity - reserved_quantity), 0)::int AS available_stock
       FROM product_variant_stocks WHERE variant_id = $1`,
      [variant_id]
    );
    const stock = Number(stRes.rows[0]?.available_stock || 0);
    if (stock <= 0) {
      await query(`DELETE FROM cart_items WHERE user_id = $1 AND variant_id = $2`, [auth.user.id, variant_id]);
      return NextResponse.json({ ok: false, code: 'OUT_OF_STOCK', error: 'Item is out of stock and was removed from your cart.' }, { status: 409 });
    }
    if (quantity > stock) {
      return NextResponse.json({ ok: false, code: 'INSUFFICIENT_STOCK', error: `Only ${stock} item(s) available in stock.`, available_stock: stock }, { status: 409 });
    }

    await query(
      `UPDATE cart_items SET quantity = $1, updated_at = NOW() WHERE user_id = $2 AND variant_id = $3`,
      [quantity, auth.user.id, variant_id]
    );
    return NextResponse.json({ ok: true, data: { variant_id, quantity, available_stock: stock } });
  } catch (err) {
    console.error('[api/user/cart:PATCH]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const auth = await requireUser();
    if (!auth.ok) return auth.response;
    const { searchParams } = new URL(request.url);
    const variantId = searchParams.get('variant_id');
    const clear = searchParams.get('clear') === 'true';

    if (clear) {
      await query(`DELETE FROM cart_items WHERE user_id = $1`, [auth.user.id]);
      return NextResponse.json({ ok: true, data: { cleared: true } });
    }
    if (!variantId) return NextResponse.json({ ok: false, error: 'variant_id required.' }, { status: 400 });
    await query(`DELETE FROM cart_items WHERE user_id = $1 AND variant_id = $2`, [auth.user.id, variantId]);
    return NextResponse.json({ ok: true, data: { deleted: true } });
  } catch (err) {
    console.error('[api/user/cart:DELETE]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
