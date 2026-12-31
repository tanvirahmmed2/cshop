import { NextResponse } from 'next/server';
import { requireManagerPermission } from '@/lib/middlewares/manager';
import {
  getPathaoAreas,
  getPathaoCities,
  getPathaoPriceEstimate,
  getPathaoPublicStatus,
  getPathaoStores,
  getPathaoZones,
  isPathaoConfigured,
} from '@/lib/couriers/pathao';

export async function GET(request) {
  try {
    const auth = await requireManagerPermission('orders.view');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const type = (searchParams.get('type') || 'cities').trim();

    if (!isPathaoConfigured()) {
      return NextResponse.json({
        ok: true,
        data: [],
        meta: { configured: false, config: getPathaoPublicStatus() },
      });
    }

    if (type === 'stores') {
      const data = await getPathaoStores();
      return NextResponse.json({ ok: true, data, meta: { configured: true } });
    }
    if (type === 'cities') {
      const data = await getPathaoCities();
      return NextResponse.json({ ok: true, data, meta: { configured: true } });
    }
    if (type === 'zones') {
      const cityId = Number(searchParams.get('city_id'));
      if (!cityId) return NextResponse.json({ ok: false, error: 'city_id is required.' }, { status: 400 });
      const data = await getPathaoZones(cityId);
      return NextResponse.json({ ok: true, data, meta: { configured: true } });
    }
    if (type === 'areas') {
      const zoneId = Number(searchParams.get('zone_id'));
      if (!zoneId) return NextResponse.json({ ok: false, error: 'zone_id is required.' }, { status: 400 });
      const data = await getPathaoAreas(zoneId);
      return NextResponse.json({ ok: true, data, meta: { configured: true } });
    }
    if (type === 'price') {
      const cityId = Number(searchParams.get('city_id'));
      const zoneId = Number(searchParams.get('zone_id'));
      const weight = Number(searchParams.get('weight') || 0.5);
      const deliveryType = Number(searchParams.get('delivery_type') || 48);
      if (!cityId || !zoneId) return NextResponse.json({ ok: false, error: 'city_id and zone_id are required.' }, { status: 400 });
      const data = await getPathaoPriceEstimate({ recipientCity: cityId, recipientZone: zoneId, itemWeight: weight, deliveryType });
      return NextResponse.json({ ok: true, data, meta: { configured: true } });
    }

    return NextResponse.json({ ok: false, error: 'Invalid type parameter.' }, { status: 400 });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    if (err?.status) return NextResponse.json({ ok: false, code: err.code, error: err.message }, { status: err.status });
    console.error('[api/manager/pathao/locations:GET]', err.message);
    return NextResponse.json({ ok: false, error: err.message || 'Internal server error.' }, { status: 500 });
  }
}
