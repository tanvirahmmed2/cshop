import { NextResponse } from 'next/server';
import { z } from 'zod';
import { query, withTransaction } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function makeCode(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

const transferSchema = z.object({
  from_balance_id: z.string().uuid('Select a central balance account.'),
  to_branch_balance_id: z.string().uuid('Select a branch balance account.'),
  amount: z.coerce.number().positive('Transfer amount must be greater than zero.'),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
});

export async function GET() {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const res = await query(
      `SELECT bt.id, bt.transfer_number, bt.from_balance_id, bal.name AS from_balance_name,
              bt.to_branch_id, br.name AS to_branch_name, bt.to_branch_balance_id,
              bt.amount, bt.currency, bt.from_balance_before, bt.from_balance_after,
              bt.to_balance_before, bt.to_balance_after, bt.notes, bt.transferred_by_type, bt.created_at
       FROM balance_transfers bt
       LEFT JOIN balances bal ON bal.id = bt.from_balance_id
       LEFT JOIN branches br ON br.id = bt.to_branch_id
       ORDER BY bt.created_at DESC
       LIMIT 100`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/branch-balances/transfer:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const auth = await requireAdminPermission('balances.manage');
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = transferSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' }, { status: 422 });
    }
    const d = parsed.data;

    const transfer = await withTransaction(async (client) => {
      // Lock BOTH accounts to prevent race conditions and overdrafts
      const fromRes = await client.query(
        `SELECT id, name, currency, current_balance FROM balances WHERE id = $1 AND is_active = TRUE FOR UPDATE`,
        [d.from_balance_id]
      );
      const fromBal = fromRes.rows[0];
      if (!fromBal) {
        const err = new Error('Central balance account not found or inactive.');
        err.status = 404;
        throw err;
      }

      const toRes = await client.query(
        `SELECT bb.id, bb.branch_id, bb.currency, bb.current_balance, b.name AS branch_name
         FROM branch_balances bb
         LEFT JOIN branches b ON b.id = bb.branch_id
         WHERE bb.id = $1 AND bb.is_active = TRUE
         FOR UPDATE OF bb`,
        [d.to_branch_balance_id]
      );
      const toBal = toRes.rows[0];
      if (!toBal) {
        const err = new Error('Branch balance account not found or inactive.');
        err.status = 404;
        throw err;
      }

      if (fromBal.currency !== toBal.currency) {
        const err = new Error(`Currency mismatch: ${fromBal.currency} vs ${toBal.currency}.`);
        err.status = 400;
        throw err;
      }

      const fromBefore = Number(fromBal.current_balance || 0);
      if (d.amount > fromBefore + 0.009) {
        const err = new Error(`Insufficient central balance. Available: ৳${fromBefore.toFixed(2)}.`);
        err.status = 400;
        err.code = 'INSUFFICIENT_BALANCE';
        throw err;
      }

      const fromAfter = Number((fromBefore - d.amount).toFixed(2));
      const toBefore = Number(toBal.current_balance || 0);
      const toAfter = Number((toBefore + d.amount).toFixed(2));

      await client.query(`UPDATE balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [fromAfter, fromBal.id]);
      await client.query(`UPDATE branch_balances SET current_balance = $1, updated_at = NOW() WHERE id = $2`, [toAfter, toBal.id]);

      const ins = await client.query(
        `INSERT INTO balance_transfers
           (transfer_number, from_balance_id, to_branch_id, to_branch_balance_id, amount, currency,
            from_balance_before, from_balance_after, to_balance_before, to_balance_after,
            notes, transferred_by, transferred_by_type)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'admin')
         RETURNING *`,
        [
          makeCode('TRF'), fromBal.id, toBal.branch_id, toBal.id, d.amount, fromBal.currency,
          fromBefore, fromAfter, toBefore, toAfter,
          d.notes || `Transfer from ${fromBal.name} to ${toBal.branch_name || 'branch'}`, auth.admin.id,
        ]
      );
      return ins.rows[0];
    });

    await logAdminActivity({
      account: auth.admin,
      branchId: transfer.to_branch_id,
      module: 'branch-balances',
      action: 'transfer_central_to_branch',
      entityType: 'balance_transfers',
      entityId: transfer.id,
      request,
    });

    return NextResponse.json({
      ok: true,
      message: `Transferred ৳${Number(d.amount).toFixed(2)} to branch balance.`,
      data: transfer,
    }, { status: 201 });
  } catch (err) {
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/admin/branch-balances/transfer:POST]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
