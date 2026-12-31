import crypto from 'crypto';
import {
  STEADFAST_API_KEY,
  STEADFAST_BASE_URL,
  STEADFAST_SECRET_KEY,
  STEADFAST_WEBHOOK_TOKEN,
} from '@/lib/database/secret';
import { normalizePhone } from '@/lib/phone';

const DEFAULT_BASE_URL = 'https://portal.packzy.com/api/v1';

export function getSteadfastConfig() {
  return {
    baseUrl: (process.env.STEADFAST_BASE_URL || STEADFAST_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    apiKey: (process.env.STEADFAST_API_KEY || STEADFAST_API_KEY || '').trim(),
    secretKey: (process.env.STEADFAST_SECRET_KEY || STEADFAST_SECRET_KEY || '').trim(),
    webhookToken: (process.env.STEADFAST_WEBHOOK_TOKEN || STEADFAST_WEBHOOK_TOKEN || '').trim(),
  };
}

export function isSteadfastConfigured() {
  const cfg = getSteadfastConfig();
  return Boolean(cfg.apiKey && cfg.secretKey);
}

export function getSteadfastPublicStatus() {
  const cfg = getSteadfastConfig();
  return {
    configured: isSteadfastConfigured(),
    base_url: cfg.baseUrl,
    has_webhook_token: Boolean(cfg.webhookToken),
    missing_keys: [
      !cfg.apiKey && 'STEADFAST_API_KEY',
      !cfg.secretKey && 'STEADFAST_SECRET_KEY',
    ].filter(Boolean),
  };
}

export function verifySteadfastWebhook(request) {
  const cfg = getSteadfastConfig();
  if (!cfg.webhookToken) return { ok: true, enforced: false };
  const authHeader = String(request.headers.get('authorization') || '').trim();
  const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : authHeader;
  if (!token) return { ok: false, enforced: true };
  const expectedBuf = Buffer.from(cfg.webhookToken);
  const tokenBuf = Buffer.from(token);
  if (expectedBuf.length !== tokenBuf.length) return { ok: false, enforced: true };
  return { ok: crypto.timingSafeEqual(expectedBuf, tokenBuf), enforced: true };
}

function getHeaders(cfg) {
  return {
    'Api-Key': cfg.apiKey,
    'Secret-Key': cfg.secretKey,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

function ensureConfigured() {
  const cfg = getSteadfastConfig();
  if (!cfg.apiKey || !cfg.secretKey) {
    const err = new Error('Steadfast is not configured. Set STEADFAST_API_KEY and STEADFAST_SECRET_KEY in .env.');
    err.status = 503;
    err.code = 'STEADFAST_NOT_CONFIGURED';
    throw err;
  }
  return cfg;
}

/**
 * Dispatches a single order parcel to Steadfast Courier.
 */
export async function createSteadfastOrder({
  invoice,
  recipientName,
  recipientPhone,
  recipientAddress,
  codAmount = 0,
  note = '',
  itemDescription = '',
  deliveryType = 0,
}) {
  const cfg = ensureConfigured();
  const normalized = normalizePhone(recipientPhone) || String(recipientPhone || '').trim();

  const res = await fetch(`${cfg.baseUrl}/create_order`, {
    method: 'POST',
    headers: getHeaders(cfg),
    body: JSON.stringify({
      invoice: String(invoice),
      recipient_name: String(recipientName || 'Customer').slice(0, 100),
      recipient_phone: String(normalized).slice(0, 20),
      recipient_address: String(recipientAddress || '').slice(0, 250),
      cod_amount: Math.max(0, Number(Number(codAmount || 0).toFixed(2))),
      note: String(note || '').slice(0, 250),
      ...(itemDescription ? { item_description: String(itemDescription).slice(0, 250) } : {}),
      ...(Number(deliveryType) === 1 ? { delivery_type: 1 } : {}),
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

/**
 * Dispatches multiple orders (up to 500) to Steadfast Courier.
 */
export async function createSteadfastBulkOrders(orders = []) {
  const cfg = ensureConfigured();
  const payload = orders.slice(0, 500).map((o) => ({
    invoice: String(o.invoice),
    recipient_name: String(o.recipientName || 'Customer').slice(0, 100),
    recipient_phone: String(normalizePhone(o.recipientPhone) || o.recipientPhone || '').slice(0, 20),
    recipient_address: String(o.recipientAddress || '').slice(0, 250),
    cod_amount: Math.max(0, Number(Number(o.codAmount || 0).toFixed(2))),
    note: String(o.note || '').slice(0, 250),
  }));

  const res = await fetch(`${cfg.baseUrl}/create_order/bulk-order`, {
    method: 'POST',
    headers: getHeaders(cfg),
    body: JSON.stringify({ data: payload }),
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.message || 'Steadfast bulk order creation failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return json;
}

export async function getSteadfastStatusByConsignment(consignmentId) {
  const cfg = ensureConfigured();
  const res = await fetch(`${cfg.baseUrl}/status_by_cid/${encodeURIComponent(consignmentId)}`, {
    headers: getHeaders(cfg),
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Steadfast status.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return json;
}

export async function getSteadfastStatusByInvoice(invoice) {
  const cfg = ensureConfigured();
  const res = await fetch(`${cfg.baseUrl}/status_by_invoice/${encodeURIComponent(invoice)}`, {
    headers: getHeaders(cfg),
    cache: 'no-store',
  });
  return res.json().catch(() => ({}));
}

export async function getSteadfastStatusByTrackingCode(trackingCode) {
  const cfg = ensureConfigured();
  const res = await fetch(`${cfg.baseUrl}/status_by_trackingcode/${encodeURIComponent(trackingCode)}`, {
    headers: getHeaders(cfg),
    cache: 'no-store',
  });
  return res.json().catch(() => ({}));
}

export async function getSteadfastBalance() {
  const cfg = ensureConfigured();
  const res = await fetch(`${cfg.baseUrl}/get_balance`, {
    headers: getHeaders(cfg),
    cache: 'no-store',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json?.message || 'Failed to fetch Steadfast balance.');
    err.status = 502;
    err.raw = json;
    throw err;
  }
  return json;
}
