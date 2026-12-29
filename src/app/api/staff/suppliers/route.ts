import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { requireStaffPermission } from '@/lib/middlewares/staff';

export async function GET() {
  try {
    const auth = await requireStaffPermission('inventory.view');
    if (!auth.ok) return auth.response;
    const res = await query(`SELECT id, supplier_code, company_name, contact_person, email, phone, city, country, is_active FROM suppliers WHERE deleted_at IS NULL ORDER BY company_name ASC LIMIT 100`);
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
