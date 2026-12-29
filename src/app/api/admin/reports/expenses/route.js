import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireAdminPermission } from '@/lib/middlewares/admin';
export async function GET() {
    try {
        const auth = await requireAdminPermission('reports.view');
        if (!auth.ok)
            return auth.response;
        const res = await query(`SELECT e.id, e.expense_number, b.name AS branch_name, e.expense_group, e.category_name, e.title, e.amount, e.expense_date, e.status, e.created_at
       FROM expenses e LEFT JOIN branches b ON b.id = e.branch_id
       WHERE e.deleted_at IS NULL ORDER BY e.expense_date DESC LIMIT 100`);
        const total = res.rows.reduce((sum, r) => sum + Number(r.amount || 0), 0);
        return NextResponse.json({ ok: true, data: res.rows, meta: { total_amount: total } });
    }
    catch (err) {
        if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_'))
            throw err;
        console.error('[api/admin/reports/expenses:GET]', err?.message);
        return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
    }
}
