export const SITE_NAME = 'Monihari';
export const SITE_ADDRESS = 'Tarkanda, Mymensingh';
// Temporary alias for legacy typo imports
export const SITE_ADRESS = SITE_ADDRESS;
export const SITE_CONTACT = '019862743';
export const SITE_EMAIL = 'support@monihari.com';
export const SITE_DESCRIPTION = 'Everything , anything order now!';

export const SUPABASE_HOST = process.env.SUPABASE_HOST;
export const SUPABASE_PORT = process.env.SUPABASE_PORT;
export const SUPABASE_DATABASE = process.env.SUPABASE_DATABASE;
export const SUPABASE_USER = process.env.SUPABASE_USER;
export const SUPABASE_PASSWORD = process.env.SUPABASE_PASSWORD;

export const REDIS_URL = process.env.REDIS_URL || '';
export const REDIS_TLS = process.env.REDIS_TLS || 'true';
export const REDIS_CA_CERT = process.env.REDIS_CA_CERT || '';
export const REDIS_TLS_REJECT_UNAUTHORIZED = process.env.REDIS_TLS_REJECT_UNAUTHORIZED || 'true';
export const NEXT_PUBLIC_SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || '';

export const ADMIN_SESSION_COOKIE = process.env.ADMIN_SESSION_COOKIE;
export const MANAGER_SESSION_COOKIE = process.env.MANAGER_SESSION_COOKIE;
export const STAFF_SESSION_COOKIE = process.env.STAFF_SESSION_COOKIE;
export const USER_SESSION_COOKIE = process.env.USER_SESSION_COOKIE;
export const LIVE_CHAT_COOKIE = process.env.LIVE_CHAT_COOKIE || 'cshop_live_chat_token';
export const SESSION_DAYS = Number(process.env.SESSION_DAYS || 7);

export const META_APP_ID = process.env.META_APP_ID || '';
export const META_APP_SECRET = process.env.META_APP_SECRET || '';
export const META_WEBHOOK_VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || '';
export const META_API_VERSION = process.env.META_API_VERSION || 'v21.0';
export const META_PAGE_ACCESS_TOKEN = process.env.META_PAGE_ACCESS_TOKEN || '';
export const META_WHATSAPP_TOKEN = process.env.META_WHATSAPP_TOKEN || '';
export const META_WHATSAPP_PHONE_ID = process.env.META_WHATSAPP_PHONE_ID || '';
export const META_INSTAGRAM_ACCESS_TOKEN = process.env.META_INSTAGRAM_ACCESS_TOKEN || '';
