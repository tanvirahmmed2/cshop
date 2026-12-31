import { query } from '@/lib/database/db';
import { sendSms } from '@/lib/database/smsSender';
import { SITE_NAME } from '@/lib/database/secret';
import { normalizePhone } from '@/lib/phone';

/**
 * Sends an SMS alert to ALL active shareholders and logs each attempt in `sms_logs`.
 * Never throws so SMS gateway errors can never corrupt or roll back DB transactions.
 */
export async function notifyShareholdersBySms({ eventType = 'equity_update', message }) {
  const safeMsg = String(message || '').trim();
  if (!safeMsg) return { total: 0, sent: 0, failed: 0 };

  let total = 0;
  let sent = 0;
  let failed = 0;

  try {
    const shRes = await query(
      `SELECT id, full_name, phone FROM shareholders
       WHERE deleted_at IS NULL AND status = 'active' AND phone IS NOT NULL AND TRIM(phone) <> ''`
    );
    const recipients = shRes.rows;
    total = recipients.length;

    const finalText = safeMsg.includes(SITE_NAME) ? safeMsg : `${SITE_NAME} Alert: ${safeMsg}`;

    await Promise.allSettled(
      recipients.map(async (sh) => {
        const phone = normalizePhone(sh.phone) || String(sh.phone).trim();
        let status = 'failed';
        let provider = 'zendsms';
        let errorMessage = null;

        try {
          if (!phone || /^010000000\d\d$/.test(phone)) {
            throw new Error('Placeholder or invalid shareholder phone number.');
          }
          const result = await sendSms({
            phone,
            message: finalText,
            purpose: eventType,
            clientRef: `sh-${eventType}-${sh.id.slice(0, 8)}-${Date.now().toString(36)}`,
          });
          provider = result.provider || 'zendsms';
          status = result.sent ? 'sent' : (result.fallback ? 'skipped_unconfigured' : 'failed');
          if (status === 'sent' || status === 'skipped_unconfigured') sent += 1;
          else failed += 1;
        } catch (err) {
          failed += 1;
          errorMessage = err?.message || 'SMS send failed';
        }

        await query(
          `INSERT INTO sms_logs (recipient_phone, message, purpose, provider, status, error_message, sent_at)
           VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $5 = 'sent' THEN NOW() ELSE NULL END)`,
          [phone || 'unknown', finalText, eventType, provider, status, errorMessage]
        ).catch((logErr) => console.error('[shareholderSms:log]', logErr?.message || logErr));
      })
    );
  } catch (err) {
    console.error('[shareholderSms]', err?.message || err);
  }

  return { total, sent, failed };
}
