import crypto from 'crypto';
import {
  PATHAO_BASE_URL,
  PATHAO_CLIENT_ID,
  PATHAO_CLIENT_SECRET,
  PATHAO_PASSWORD,
  PATHAO_STORE_ID,
  PATHAO_USERNAME,
  PATHAO_WEBHOOK_SECRET,
} from '@/lib/database/secret';
import { normalizePhone } from '@/lib/phone';

const DEFAULT_BASE_URL = 'https://api-hermes.pathao.com';

export function getPathaoConfig() {
  return {
    baseUrl: (process.env.PATHAO_BASE_URL || PATHAO_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    clientId: (process.env.PATHAO_CLIENT_ID || PATHAO_CLIENT_ID || '').trim(),
    clientSecret: (process.env.PATHAO_CLIENT_SECRET || PATHAO_CLIENT_SECRET || '').trim(),
    username: (process.env.PATHAO_USERNAME || PATHAO_USERNAME || '').trim(),
    password: (process.env.PATHAO_PASSWORD || PATHAO_PASSWORD || '').trim(),
    storeId: (process.env.PATHAO_STORE_ID || PATHAO_STORE_ID || '').trim(),
    webhookSecret: (process.env.PATHAO_WEBHOOK_SECRET || PATHAO_WEBHOOK_SECRET || '').trim(),
  };
}

export function isPathaoConfigured() {
  const cfg = getPathaoConfig();
  return Boolean(cfg.clientId && cfg.clientSecret && cfg.username && cfg.password && cfg.storeId);
}

export function getPathaoPublicStatus() {
  const cfg = getPathaoConfig();
  return {
    configured: isPathaoConfigured(),
    base_url: cfg.baseUrl,
    sandbox: cfg.baseUrl.includes('sandbox'),
    store_id: cfg.storeId || null,
    has_credentials: Boolean(cfg.clientId && cfg.clientSecret && cfg.username && cfg.password),
    has_webhook_secret: Boolean(cfg.webhookSecret),
    missing_keys: [
      !cfg.clientId && 'PATHAO_CLIENT_ID',
      !cfg.clientSecret && 'PATHAO_CLIENT_SECRET',
      !cfg.username && 'PATHAO_USERNAME',
      !cfg.password && 'PATHAO_PASSWORD',
      !cfg.storeId && 'PATHAO_STORE_ID',
    ].filter(Boolean),
  };
}

export function verifyPathaoWebhook(request) {
  const cfg = getPathaoConfig();
  if (!cfg.webhookSecret) return { ok: true, enforced: false };
  const sig = String(request.headers.get('x-pathao-signature') || '').trim();
  if (!sig) return { ok: false, enforced: true };
  const expectedBuf = Buffer.from(cfg.webhookSecret);
  const sigBuf = Buffer.from(sig);
  if (expectedBuf.length !== sigBuf.length) return { ok: false, enforced: true };
  return { ok: crypto.timingSafeEqual(expectedBuf, sigBuf), enforced: true };
}

async function getAccessToken(forceRefresh = false) {
  const cached = globalThis.__pathaoToken;
  if (!forceRefresh && cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.token;
  }

  const cfg = getPathaoConfig();
  if (!cfg.clientId || !cfg.clientSecret || !cfg.username || !cfg.password) {
    const err = new Error(
      'Pathao is not configured. Set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID in .env.'
    );
    err.status = 503;
    err.code = 'PATHAO_NOT_CONFIGURED';
    throw err;
  }

  const payload =
    !forceRefresh && cached?.refreshToken
      ? {
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          grant_type: 'refresh_token',
          refresh_token: cached.refreshToken,
        }
      : {
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          grant_type: 'password',
          username: cfg.username,
          password: cfg.password,
        };

  const res = await fetch(`${cfg.baseUrl}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.access_token) {
    if (!forceRefresh && cached?.refreshToken) {
      globalThis.__pathaoToken = null;
      return getAccessToken(true);
    }
    const err = new Error(json?.message || 'Pathao authentication failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  const ttlMs = Math.max(Number(json.expires_in || 3600) * 1000, 300_000);
  globalThis.__pathaoToken = {
    token: json.access_token,
    refreshToken: json.refresh_token || cached?.refreshToken || null,
    expiresAt: Date.now() + ttlMs,
  };
  return json.access_token;
}

async function pathaoFetch(path, options = {}, retried = false) {
  const cfg = getPathaoConfig();
  const token = await getAccessToken(false);
  const res = await fetch(`${cfg.baseUrl}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });
  if (res.status === 401 && !retried) {
    await getAccessToken(true);
    return pathaoFetch(path, options, true);
  }
  const json = await res.json().catch(() => ({}));
  return { res, json };
}

export async function getPathaoStores() {
  const { res, json } = await pathaoFetch('/aladdin/api/v1/stores');
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Pathao stores.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return Array.isArray(json?.data?.data) ? json.data.data : [];
}

export async function getPathaoCities() {
  const { res, json } = await pathaoFetch('/aladdin/api/v1/city-list');
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Pathao cities.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return Array.isArray(json?.data?.data) ? json.data.data : [];
}

export async function getPathaoZones(cityId) {
  const { res, json } = await pathaoFetch(`/aladdin/api/v1/cities/${encodeURIComponent(cityId)}/zone-list`);
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Pathao zones.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return Array.isArray(json?.data?.data) ? json.data.data : [];
}

export async function getPathaoAreas(zoneId) {
  const { res, json } = await pathaoFetch(`/aladdin/api/v1/zones/${encodeURIComponent(zoneId)}/area-list`);
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Pathao areas.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return Array.isArray(json?.data?.data) ? json.data.data : [];
}

export async function getPathaoPriceEstimate({
  storeId,
  recipientCity,
  recipientZone,
  deliveryType = 48,
  itemType = 2,
  itemWeight = 0.5,
}) {
  const cfg = getPathaoConfig();
  const { res, json } = await pathaoFetch('/aladdin/api/v1/merchant/price-plan', {
    method: 'POST',
    body: JSON.stringify({
      store_id: Number(storeId || cfg.storeId),
      item_type: Number(itemType) || 2,
      delivery_type: Number(deliveryType) || 48,
      item_weight: Math.max(0.5, Number(itemWeight) || 0.5),
      recipient_city: Number(recipientCity) || 1,
      recipient_zone: Number(recipientZone) || 1,
    }),
  });
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to calculate Pathao delivery charge.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return json?.data || null;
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
  deliveryType = 48,
  itemType = 2,
  itemQuantity = 1,
  itemWeight = 0.5,
  amountToCollect = 0,
  itemDescription = '',
  specialInstruction = '',
  storeId = null,
}) {
  const cfg = getPathaoConfig();
  if (!isPathaoConfigured()) {
    const err = new Error(
      'Pathao is not configured. Set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID in .env.'
    );
    err.status = 503;
    err.code = 'PATHAO_NOT_CONFIGURED';
    throw err;
  }

  const normalized = normalizePhone(recipientPhone) || String(recipientPhone || '').trim();
  const payload = {
    store_id: Number(storeId || cfg.storeId),
    merchant_order_id: String(merchantOrderId),
    recipient_name: String(recipientName || 'Customer').slice(0, 100),
    recipient_phone: String(normalized).slice(0, 20),
    recipient_address: String(recipientAddress || '').slice(0, 220),
    recipient_city: Number(recipientCity) || 1,
    recipient_zone: Number(recipientZone) || 1,
    ...(recipientArea ? { recipient_area: Number(recipientArea) } : {}),
    delivery_type: Number(deliveryType) === 12 ? 12 : 48,
    item_type: Number(itemType) === 1 ? 1 : 2,
    special_instruction: String(specialInstruction || '').slice(0, 200),
    item_quantity: Math.max(1, Number(itemQuantity) || 1),
    item_weight: Math.max(0.5, Number(itemWeight) || 0.5),
    item_description: String(itemDescription || 'Order items').slice(0, 250),
    amount_to_collect: Math.max(0, Math.round(Number(amountToCollect) || 0)),
  };

  const { res, json } = await pathaoFetch('/aladdin/api/v1/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok || !json?.data?.consignment_id) {
    const detail = json?.errors ? Object.values(json.errors).flat().join('; ') : '';
    const err = new Error(detail || json?.message || 'Pathao order creation failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  return {
    provider: 'pathao',
    consignment_id: String(json.data.consignment_id),
    tracking_code: String(json.data.consignment_id),
    status: String(json.data.order_status || 'Pending').toLowerCase(),
    delivery_fee: json.data.delivery_fee ?? null,
    raw: json,
  };
}

export async function getPathaoOrderInfo(consignmentId) {
  const { res, json } = await pathaoFetch(`/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}/info`);
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Pathao order status.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return json?.data || json;
}
