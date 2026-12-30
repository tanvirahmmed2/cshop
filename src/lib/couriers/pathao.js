const DEFAULT_BASE_URL = 'https://api-hermes.pathao.com';

export function getPathaoConfig() {
  return {
    baseUrl: (process.env.PATHAO_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    clientId: (process.env.PATHAO_CLIENT_ID || '').trim(),
    clientSecret: (process.env.PATHAO_CLIENT_SECRET || '').trim(),
    username: (process.env.PATHAO_USERNAME || '').trim(),
    password: (process.env.PATHAO_PASSWORD || '').trim(),
    storeId: (process.env.PATHAO_STORE_ID || '').trim(),
  };
}

export function isPathaoConfigured() {
  const cfg = getPathaoConfig();
  return Boolean(cfg.clientId && cfg.clientSecret && cfg.username && cfg.password && cfg.storeId);
}

async function getAccessToken() {
  const cached = globalThis.__pathaoToken;
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.token;
  }

  const cfg = getPathaoConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.username || !cfg.password) {
    const err = new Error('Pathao is not configured. Set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID in .env.');
    err.status = 503;
    err.code = 'PATHAO_NOT_CONFIGURED';
    throw err;
  }

  const res = await fetch(`${cfg.baseUrl}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: 'password',
      username: cfg.username,
      password: cfg.password,
    }),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    const err = new Error(json?.message || 'Pathao authentication failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  const ttlMs = Math.max(Number(json.expires_in || 3600) * 1000, 300_000);
  globalThis.__pathaoToken = { token: json.access_token, expiresAt: Date.now() + ttlMs };
  return json.access_token;
}

/**
 * Dispatches an order parcel to Pathao Courier.
 */
export async function createPathaoOrder({
  merchantOrderId,
  recipientName,
  recipientPhone,
  recipientAddress,
  recipientCity = 1,
  recipientZone = 1,
  recipientArea = null,
  itemQuantity = 1,
  itemWeight = 0.5,
  amountToCollect = 0,
  itemDescription = '',
  specialInstruction = '',
}) {
  const cfg = getPathaoConfig();
  if (!isPathaoConfigured()) {
    const err = new Error('Pathao is not configured. Set PATHAO_* variables in .env.');
    err.status = 503;
    err.code = 'PATHAO_NOT_CONFIGURED';
    throw err;
  }

  const token = await getAccessToken();
  const payload = {
    store_id: Number(cfg.storeId),
    merchant_order_id: String(merchantOrderId),
    recipient_name: String(recipientName || 'Customer').slice(0, 100),
    recipient_phone: String(recipientPhone || '').slice(0, 20),
    recipient_address: String(recipientAddress || '').slice(0, 220),
    recipient_city: Number(recipientCity) || 1,
    recipient_zone: Number(recipientZone) || 1,
    ...(recipientArea ? { recipient_area: Number(recipientArea) } : {}),
    delivery_type: 48,
    item_type: 2,
    special_instruction: String(specialInstruction || '').slice(0, 200),
    item_quantity: Math.max(1, Number(itemQuantity) || 1),
    item_weight: Math.max(0.5, Number(itemWeight) || 0.5),
    item_description: String(itemDescription || 'Order items').slice(0, 250),
    amount_to_collect: Math.max(0, Math.round(Number(amountToCollect) || 0)),
  };

  const res = await fetch(`${cfg.baseUrl}/aladdin/api/v1/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data?.consignment_id) {
    const err = new Error(json?.message || 'Pathao order creation failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  return {
    provider: 'pathao',
    consignment_id: String(json.data.consignment_id),
    tracking_code: String(json.data.consignment_id),
    status: String(json.data.order_status || 'Pending').toLowerCase(),
    raw: json,
  };
}

export async function getPathaoOrderInfo(consignmentId) {
  const cfg = getPathaoConfig();
  const token = await getAccessToken();
  const res = await fetch(`${cfg.baseUrl}/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    cache: 'no-store',
  });
  return res.json().catch(() => ({}));
}
