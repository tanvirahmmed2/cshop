const DEFAULT_BASE_URL = 'https://portal.packzy.com/api/v1';

export function getSteadfastConfig() {
  return {
    baseUrl: (process.env.STEADFAST_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    apiKey: (process.env.STEADFAST_API_KEY || '').trim(),
    secretKey: (process.env.STEADFAST_SECRET_KEY || '').trim(),
  };
}

export function isSteadfastConfigured() {
  const cfg = getSteadfastConfig();
  return Boolean(cfg.apiKey && cfg.secretKey);
}

/**
 * Dispatches an order parcel to Steadfast Courier.
 */
export async function createSteadfastOrder({
  invoice,
  recipientName,
  recipientPhone,
  recipientAddress,
  codAmount = 0,
  note = '',
}) {
  const cfg = getSteadfastConfig();
  if (!isSteadfastConfigured()) {
    const err = new Error('Steadfast is not configured. Set STEADFAST_API_KEY and STEADFAST_SECRET_KEY in .env.');
    err.status = 503;
    err.code = 'STEADFAST_NOT_CONFIGURED';
    throw err;
  }

  const res = await fetch(`${cfg.baseUrl}/create_order`, {
    method: 'POST',
    headers: {
      'Api-Key': cfg.apiKey,
      'Secret-Key': cfg.secretKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      invoice: String(invoice),
      recipient_name: String(recipientName || 'Customer').slice(0, 100),
      recipient_phone: String(recipientPhone || '').slice(0, 20),
      recipient_address: String(recipientAddress || '').slice(0, 250),
      cod_amount: Math.max(0, Number(Number(codAmount || 0).toFixed(2))),
      note: String(note || '').slice(0, 250),
    }),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  const consignment = json?.consignment || {};
  if (!res.ok || Number(json?.status) !== 200 || !consignment?.consignment_id) {
    const err = new Error(json?.message || 'Steadfast order creation failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  return {
    provider: 'steadfast',
    consignment_id: String(consignment.consignment_id),
    tracking_code: String(consignment.tracking_code || consignment.consignment_id),
    status: String(consignment.status || 'in_review').toLowerCase(),
    raw: json,
  };
}

export async function getSteadfastStatusByConsignment(consignmentId) {
  const cfg = getSteadfastConfig();
  if (!isSteadfastConfigured()) throw new Error('Steadfast is not configured.');
  const res = await fetch(`${cfg.baseUrl}/status_by_cid/${encodeURIComponent(consignmentId)}`, {
    headers: { 'Api-Key': cfg.apiKey, 'Secret-Key': cfg.secretKey, Accept: 'application/json' },
    cache: 'no-store',
  });
  return res.json().catch(() => ({}));
}
