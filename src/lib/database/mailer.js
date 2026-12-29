import nodemailer from 'nodemailer';
let transporter = null;
let transporterKey = '';
function resolveBrevoConfig() {
    const host = (process.env.BREVO_HOST || process.env.SMTP_HOST || 'smtp-relay.brevo.com').trim();
    const port = Number(process.env.BREVO_PORT || process.env.SMTP_PORT || 587);
    const rawSecure = process.env.BREVO_SECURE ?? process.env.SMTP_SECURE;
    const secure = rawSecure !== undefined && String(rawSecure).trim() !== ''
        ? String(rawSecure).trim().toLowerCase() === 'true'
        : port === 465;
    const user = (process.env.BREVO_USER || process.env.SMTP_USER || '').trim();
    const pass = (process.env.BREVO_PASSWORD || process.env.SMTP_PASSWORD || '').trim();
    const from = (process.env.BREVO_FROM || process.env.SMTP_FROM || 'Monihari <support@monihari.com>').trim();
    return { host, port, secure, user, pass, from };
}
export function isMailerConfigured() {
    const cfg = resolveBrevoConfig();
    return Boolean(cfg.host && cfg.user && cfg.pass);
}
function getTransporter() {
    const cfg = resolveBrevoConfig();
    if (!cfg.host || !cfg.user || !cfg.pass) {
        return null;
    }
    const nextKey = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}`;
    if (!transporter || transporterKey !== nextKey) {
        transporter = nodemailer.createTransport({
            host: cfg.host,
            port: cfg.port,
            secure: cfg.secure,
            auth: {
                user: cfg.user,
                pass: cfg.pass,
            },
            // STARTTLS is used on port 587 for Brevo SMTP relay
            ...(cfg.port === 587 && !cfg.secure ? { requireTLS: true } : {}),
        });
        transporterKey = nextKey;
    }
    return transporter;
}
export async function verifyMailer() {
    const cfg = resolveBrevoConfig();
    const transport = getTransporter();
    if (!transport) {
        return {
            configured: false,
            verified: false,
            host: cfg.host,
            port: cfg.port,
            error: 'BREVO_USER or BREVO_PASSWORD is missing in .env.',
        };
    }
    try {
        await transport.verify();
        return {
            configured: true,
            verified: true,
            host: cfg.host,
            port: cfg.port,
            from: cfg.from,
            error: null,
        };
    }
    catch (err) {
        return {
            configured: true,
            verified: false,
            host: cfg.host,
            port: cfg.port,
            from: cfg.from,
            error: err?.message || String(err),
        };
    }
}
export async function sendMail({ to, subject, html, text, from, cc, bcc, replyTo }) {
    const cfg = resolveBrevoConfig();
    const mailFrom = from || cfg.from;
    const transport = getTransporter();
    if (!transport) {
        console.info('[mailer:dev-fallback]', { to, subject, preview: (text || html || '').slice(0, 120) });
        return { queued: false, fallback: true, messageId: `dev-${Date.now()}` };
    }
    const info = await transport.sendMail({
        from: mailFrom,
        to,
        cc,
        bcc,
        replyTo,
        subject,
        html,
        text,
    });
    return { queued: true, fallback: false, messageId: info.messageId };
}
const mailer = { sendMail, verifyMailer, isMailerConfigured };
export default mailer;
