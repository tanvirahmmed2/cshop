const DEFAULT_BASE_URL = 'https://api.paystation.com.bd';

export function getPayStationConfig() {
  return {
    baseUrl: (process.env.PAYSTATION_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ''),
    merchantId: (process.env.PAYSTATION_MERCHANT_ID || '').trim(),
    password: (process.env.PAYSTATION_PASSWORD || '').trim(),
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

  const form = new URLSearchParams({
    merchantId: cfg.merchantId,
    password: cfg.password,
    invoice_number: String(invoiceNumber),
    currency: 'BDT',
    payment_amount: String(Number(amount).toFixed(2)),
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
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || String(json?.status_code) !== '200' || !json?.payment_url) {
    const err = new Error(json?.message || 'PayStation payment initiation failed.');
    err.status = 502;
    err.raw = json;
    throw err;
  }

  return {
    payment_url: json.payment_url,
    invoice_number: json.invoice_number || invoiceNumber,
    raw: json,
  };
}

/**
 * Verifies a PayStation transaction status by invoice number.
 * Returns { verified, status, trx_id, amount, raw }.
 */
export async function verifyPayStationTransaction({ invoiceNumber }) {
  const cfg = getPayStationConfig();
  if (!cfg.merchantId) {
    const err = new Error('PayStation merchantId missing in .env.');
    err.status = 503;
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
  });

  const json = await res.json().catch(() => ({}));
  const data = json?.data || {};
  const trxStatus = String(data?.trx_status || json?.trx_status || '').toLowerCase();
  const isSuccess = String(json?.status_code) === '200' && ['success', 'successful', 'completed', 'paid'].includes(trxStatus);

  return {
    verified: isSuccess,
    status: trxStatus || (isSuccess ? 'success' : 'failed'),
    trx_id: data?.trx_id || json?.trx_id || null,
    amount: data?.payment_amount !== undefined ? Number(data.payment_amount) : null,
    raw: json,
  };
}
