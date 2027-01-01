import { SITE_NAME } from './secret';

function parseAddress(raw, fallbackName = SITE_NAME) {
  const str = String(raw || '').trim();
  if (!str) return null;
  const match = str.match(/^(.*)<([^>]+)>$/);
  if (match) {
    const name = match[1].trim().replace(/^["']|["']$/g, '');
    const email = match[2].trim();
    return name ? { name, email } : { email };
  }
  return fallbackName ? { name: fallbackName, email: str } : { email: str };
}

function stripHtmlToText(value) {
  return String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeRecipientList(input) {
  if (!input) return [];
  const items = Array.isArray(input) ? input : String(input).split(',');
  return items
    .map((entry) => {
      if (typeof entry === 'object' && entry?.email) {
        return entry.name ? { name: entry.name, email: entry.email } : { email: entry.email };
      }
      return parseAddress(entry, '');
    })
    .filter((entry) => entry && entry.email);
}

function resolveBrevoConfig() {
  return {
    apiKey: (process.env.BREVO_API_KEY || '').trim(),
    apiUrl: (process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email').trim(),
    senderName: (process.env.BREVO_SENDER_NAME || SITE_NAME).trim(),
    senderEmail: (process.env.BREVO_SENDER_EMAIL || '').trim(),
  };
}

export function isMailerConfigured() {
  const cfg = resolveBrevoConfig();
  return Boolean(cfg.apiKey && cfg.senderEmail);
}

export async function verifyMailer() {
  const cfg = resolveBrevoConfig();
  if (!cfg.apiKey || !cfg.senderEmail) {
    return {
      configured: false,
      verified: false,
      error: 'BREVO_API_KEY or BREVO_SENDER_EMAIL is missing in .env.',
    };
  }

  try {
    const res = await fetch('https://api.brevo.com/v3/account', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'api-key': cfg.apiKey,
      },
      signal: AbortSignal.timeout(15000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        configured: true,
        verified: false,
        from: `${cfg.senderName} <${cfg.senderEmail}>`,
        error: data?.message || `Brevo API returned HTTP ${res.status}`,
      };
    }
    return {
      configured: true,
      verified: true,
      accountEmail: data?.email || null,
      from: `${cfg.senderName} <${cfg.senderEmail}>`,
      error: null,
    };
  } catch (err) {
    return {
      configured: true,
      verified: false,
      from: `${cfg.senderName} <${cfg.senderEmail}>`,
      error: err?.message || String(err),
    };
  }
}

export async function sendMail({ to, subject, text, html, from, cc, bcc, replyTo }) {
  const cfg = resolveBrevoConfig();
  const cleanSubject = String(subject || '').trim();
  const plainText = text ? String(text).trim() : stripHtmlToText(html);

  if (!cfg.apiKey || !cfg.senderEmail) {
    console.info('[mailer:dev-fallback]', { to, subject: cleanSubject, preview: plainText.slice(0, 120) });
    return { queued: false, fallback: true, provider: 'dev-fallback', messageId: `dev-${Date.now()}` };
  }

  const sender = from ? parseAddress(from, cfg.senderName) : { name: cfg.senderName, email: cfg.senderEmail };
  const toList = normalizeRecipientList(to);
  if (toList.length === 0) {
    throw new Error('Recipient email address is required.');
  }
  if (!plainText) {
    throw new Error('Email text content is required.');
  }

  const payload = {
    sender,
    to: toList,
    subject: cleanSubject,
    textContent: plainText,
  };

  const ccList = normalizeRecipientList(cc);
  const bccList = normalizeRecipientList(bcc);
  if (ccList.length > 0) payload.cc = ccList;
  if (bccList.length > 0) payload.bcc = bccList;
  if (replyTo) {
    const parsedReply = parseAddress(replyTo, '');
    if (parsedReply?.email) payload.replyTo = parsedReply;
  }

  const res = await fetch(cfg.apiUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'api-key': cfg.apiKey,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`Brevo API error (${res.status}): ${data?.message || data?.code || 'Failed to send email.'}`);
  }

  return {
    queued: true,
    fallback: false,
    provider: 'brevo-api',
    messageId: data?.messageId || null,
  };
}

const mailer = { sendMail, verifyMailer, isMailerConfigured };
export default mailer;
