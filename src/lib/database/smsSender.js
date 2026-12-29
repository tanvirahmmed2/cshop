export async function sendSms({ phone, message, purpose = 'notification' }) {
  const apiUrl = process.env.SMS_API_URL;
  const apiKey = process.env.SMS_API_KEY;
  const senderId = process.env.SMS_SENDER_ID || 'Monihari';

  if (!apiUrl || !apiKey) {
    console.info('[sms:dev-fallback]', { phone, purpose, preview: String(message || '').slice(0, 120) });
    return { sent: false, fallback: true, providerId: `dev-sms-${Date.now()}` };
  }

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      to: phone,
      sender_id: senderId,
      message,
      purpose,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`SMS provider returned ${res.status}: ${errText}`);
  }

  const data = await res.json().catch(() => ({}));
  return { sent: true, fallback: false, response: data };
}

const smsSender = { sendSms };
export default smsSender;
