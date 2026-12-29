import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD,
      },
    });
  }
  return transporter;
}

export interface SendMailOptions {
  to: string | string[];
  subject: string;
  html?: string;
  text?: string;
  from?: string;
  cc?: string | string[];
  bcc?: string | string[];
}

export async function sendMail({ to, subject, html, text, from, cc, bcc }: SendMailOptions) {
  const mailFrom = from || process.env.SMTP_FROM || 'Monihari <support@monihari.com>';
  const transport = getTransporter();

  if (!transport) {
    console.info('[mailer:dev-fallback]', { to, subject, preview: (text || html || '').slice(0, 120) });
    return { queued: false, fallback: true, messageId: `dev-${Date.now()}` };
  }

  const info = await transport.sendMail({ from: mailFrom, to, cc, bcc, subject, html, text });
  return { queued: true, fallback: false, messageId: info.messageId };
}

const mailer = { sendMail };
export default mailer;
