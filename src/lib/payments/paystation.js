import {
  PAYSTATION_BASE_URL,
  PAYSTATION_MERCHANT_ID,
  PAYSTATION_PASSWORD,
  PAYSTATION_WEBHOOK_SECRET,
} from '@/lib/database/secret';

const TERMINAL_FAILURE_STATUSES = new Set(['failed', 'failure', 'cancelled', 'canceled', 'declined', 'expired', 'void']);
const SUCCESS_STATUSES = new Set(['success', 'successful', 'completed', 'paid']);

export function getPayStationConfig() {
  return {
    baseUrl: (process.env.PAYSTATION_BASE_URL || PAYSTATION_BASE_URL || 'https://api.paystation.com.bd').replace(/\/+$/, ''),
    merchantId: (process.env.PAYSTATION_MERCHANT_ID || PAYSTATION_MERCHANT_ID || '').trim(),
    password: (process.env.PAYSTATION_PASSWORD || PAYSTATION_PASSWORD || '').trim(),
    webhookSecret: (process.env.PAYSTATION_WEBHOOK_SECRET || PAYSTATION_WEBHOOK_SECRET || '').trim(),
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  };
}

export function isPayStationConfigured() {
  const cfg = getPayStationConfig();
  return Boolean(cfg.merchantId && cfg.password);
}

/**
 * Initiates a PayStation checkout session.
 * Returns { payment_url, invoice_number, raw }.
 */
export async function initiatePayStationPayment({
  invoiceNumber,
  amount,
  custName,
  custPhone,
  custEmail,
  custAddress,
  callbackUrl,
  reference = '',
  checkoutItems = '',
}) {
  const cfg = getPayStationConfig();
  if (!cfg.merchantId || !cfg.password) {
    const err = new Error('PayStation is not configured. Set PAYSTATION_MERCHANT_ID and PAYSTATION_PASSWORD in .env.');
    err.status = 503;
    err.code = 'PAYSTATION_NOT_CONFIGURED';
    throw err;
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    const err = new Error('Invalid PayStation payment amount.');
    err.status = 422;
    throw err;
  }

  const form = new URLSearchParams({
    merchantId: cfg.merchantId,
    password: cfg.password,
    invoice_number: String(invoiceNumber),
    currency: 'BDT',
    payment_amount: numericAmount.toFixed(2),
    pay_with_charge: '0',
    reference: String(reference || invoiceNumber),
    cust_name: String(custName || 'Customer').slice(0, 100),
    cust_phone: String(custPhone || '01700000000').slice(0, 20),
    cust_email: String(custEmail || 'customer@example.com').slice(0, 120),
    cust_address: String(custAddress || 'Bangladesh').slice(0, 250),
    callback_url: callbackUrl || `${cfg.siteUrl}/api/payments/paystation/callback`,
    ...(checkoutItems ? { checkout_items: String(checkoutItems).slice(0, 250) } : {}),
  });

  const res = await fetch(`${cfg.baseUrl}/initiate-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || String(json?.status_code) !== '200' || !json?.payment_url) {
    const err = new Error(json?.message || 'PayStation payment initiation failed.');
    err.status = 502;
    err.code = 'PAYSTATION_INIT_FAILED';
    throw err;
  }

  return {
    payment_url: json.payment_url,
    invoice_number: json.invoice_number || invoiceNumber,
    raw: json,
  };
}

/**
 * Verifies a PayStation transaction status by invoice number server-to-server.
 * Returns { verified, status, isExplicitFailure, trx_id, invoice_number, amount, currency, raw }.
 */
export async function verifyPayStationTransaction({ invoiceNumber }) {
  const cfg = getPayStationConfig();
  if (!cfg.merchantId) {
    const err = new Error('PayStation merchantId missing in .env.');
    err.status = 503;
    err.code = 'PAYSTATION_NOT_CONFIGURED';
    throw err;
  }

  const form = new URLSearchParams({
    invoice_number: String(invoiceNumber),
  });

  const res = await fetch(`${cfg.baseUrl}/transaction-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      merchantId: cfg.merchantId,
    },
    body: form.toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  const json = await res.json().catch(() => ({}));
  const data = json?.data || {};
  const trxStatus = String(data?.trx_status || json?.trx_status || '').trim().toLowerCase();
  const isSuccess = String(json?.status_code) === '200' && SUCCESS_STATUSES.has(trxStatus);
  const isExplicitFailure = TERMINAL_FAILURE_STATUSES.has(trxStatus);

  const rawAmount = data?.payment_amount ?? json?.payment_amount;
  const parsedAmount = rawAmount !== undefined && rawAmount !== null && rawAmount !== '' ? Number(rawAmount) : null;
  const currency = String(data?.currency || json?.currency || 'BDT').trim().toUpperCase();

  return {
    verified: isSuccess,
    status: trxStatus || (isSuccess ? 'success' : 'pending'),
    isExplicitFailure,
    trx_id: data?.trx_id || json?.trx_id || null,
    invoice_number: data?.invoice_number || json?.invoice_number || invoiceNumber,
    amount: Number.isFinite(parsedAmount) ? parsedAmount : null,
    currency,
    raw: json,
  };
}

/**
 * Strictly validates that a verified PayStation transaction matches the database order.
 * Prevents underpayment, currency mismatch, and invoice mismatch attacks.
 */
export function validatePayStationOrderMatch(verification, order) {
  if (!verification?.verified) {
    return { ok: false, reason: 'Transaction not verified as paid.' };
  }
  if (verification.invoice_number && order.paystation_invoice_number && verification.invoice_number !== order.paystation_invoice_number) {
    return { ok: false, reason: 'Invoice number mismatch.' };
  }
  if (verification.currency && verification.currency !== String(order.currency || 'BDT').toUpperCase()) {
    return { ok: false, reason: `Currency mismatch (${verification.currency}).` };
  }
  const expected = Number(order.total_amount || 0);
  if (verification.amount === null || !Number.isFinite(verification.amount)) {
    return { ok: false, reason: 'Gateway response missing payment_amount.' };
  }
  if (Math.abs(verification.amount - expected) > 0.01) {
    return { ok: false, reason: `Amount mismatch: expected ${expected.toFixed(2)}, got ${verification.amount.toFixed(2)}.` };
  }
  return { ok: true };
}
