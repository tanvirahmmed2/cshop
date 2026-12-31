import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';

export async function GET() {
  try {
    const res = await query(
      `SELECT id, district_name, delivery_charge
       FROM delivery_zones
       WHERE is_active = TRUE
       ORDER BY district_name ASC`
    );
    return NextResponse.json({ ok: true, data: res.rows });
  } catch (err) {
    console.error('[api/home/delivery-zones:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Internal server error.' }, { status: 500 });
  }
}
