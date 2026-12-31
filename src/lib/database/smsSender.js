import { normalizePhone } from '@/lib/phone';

function resolveZendSmsConfig() {
  const apiUrl = (process.env.ZENDSMS_API_URL || 'https://zendsms.com/api/v1/send-sms').trim();
  const apiKey = (process.env.ZENDSMS_API_KEY || '').trim();
  const senderId = (process.env.ZENDSMS_SENDER_ID || 'Monihari').trim();
  return { apiUrl, apiKey, senderId };
}

/**
 * Formats a phone number to Bangladesh international format required by ZendSMS (`8801XXXXXXXXX`).
 * Uses normalizePhone() to take the last 11 digits first.
 */
export function formatZendSmsRecipient(phone) {
  const last11 = normalizePhone(phone);
  if (!last11) return null;
  if (last11.length === 11 && last11.startsWith('01')) {
    return `88${last11}`;
  }
  const rawDigits = String(phone || '').replace(/\D/g, '');
  if (rawDigits.length === 13 && rawDigits.startsWith('8801')) return rawDigits;
  return last11;
}

export function isSmsConfigured() {
  const cfg = resolveZendSmsConfig();
  return Boolean(cfg.apiUrl && cfg.apiKey && cfg.senderId);
}

export async function sendSms({ phone, message, purpose = 'notification', clientRef = null }) {
  const cfg = resolveZendSmsConfig();
  const recipient = formatZendSmsRecipient(phone);

  if (!recipient) {
    throw new Error('A valid recipient phone number is required.');
  }
  if (!String(message || '').trim()) {
    throw new Error('SMS message content is required.');
  }

  if (!cfg.apiUrl || !cfg.apiKey) {
    console.info('[zendsms:dev-fallback]', {
      recipient,
      sender_id: cfg.senderId,
      purpose,
      preview: String(message || '').slice(0, 120),
    });
    return {
      sent: false,
      fallback: true,
      provider: 'dev-fallback',
      providerId: `dev-sms-${Date.now()}`,
    };
  }

  const payload = {
    recipient,
    sender_id: cfg.senderId,
    message: String(message),
    ...(clientRef ? { client_ref: String(clientRef) } : {}),
  };

  const res = await fetch(cfg.apiUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.message || data?.error || `HTTP ${res.status}`;
    throw new Error(`ZendSMS error (${res.status}): ${errMsg}`);
  }

  return {
    sent: true,
    fallback: false,
    provider: 'zendsms',
    status: data?.status || 'QUEUED',
    messageId: data?.message_id || data?.id || null,
    response: data,
  };
}

const smsSender = { sendSms, isSmsConfigured, formatZendSmsRecipient };
export default smsSender;
