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

export const REDIS_URL = process.env.REDIS_URL || process.env.AIVEN_REDIS_URI || '';
export const AIVEN_REDIS_URI = process.env.AIVEN_REDIS_URI || '';
export const AIVEN_REDIS_HOST = process.env.AIVEN_REDIS_HOST || '';
export const AIVEN_REDIS_PORT = Number(process.env.AIVEN_REDIS_PORT || 25061);
export const AIVEN_REDIS_USERNAME = process.env.AIVEN_REDIS_USERNAME || 'default';
export const AIVEN_REDIS_PASSWORD = process.env.AIVEN_REDIS_PASSWORD || '';
export const REDIS_TLS = process.env.REDIS_TLS || 'true';
export const REDIS_CA_CERT = process.env.REDIS_CA_CERT || '';
export const REDIS_TLS_REJECT_UNAUTHORIZED = process.env.REDIS_TLS_REJECT_UNAUTHORIZED || 'true';
export const NEXT_PUBLIC_SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || '';

export const BREVO_API_KEY = process.env.BREVO_API_KEY || '';
export const BREVO_API_URL = process.env.BREVO_API_URL || 'https://api.brevo.com/v3/smtp/email';
export const BREVO_SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || SITE_EMAIL;
export const BREVO_SENDER_NAME = process.env.BREVO_SENDER_NAME || SITE_NAME;

// ZendSMS Gateway (Bangladesh REST API)
export const ZENDSMS_API_URL = process.env.ZENDSMS_API_URL || 'https://zendsms.com/api/v1/send-sms';
export const ZENDSMS_API_KEY = process.env.ZENDSMS_API_KEY || '';
export const ZENDSMS_SENDER_ID = process.env.ZENDSMS_SENDER_ID || SITE_NAME;

export const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || '';
export const CLOUDINARY_API_KEY = process.env.CLOUDINARY_API_KEY || '';
export const CLOUDINARY_API_SECRET = process.env.CLOUDINARY_API_SECRET || '';
export const CLOUDINARY_FOLDER = process.env.CLOUDINARY_FOLDER || 'monihari';

export const ADMIN_SESSION_COOKIE = process.env.ADMIN_SESSION_COOKIE;
export const MANAGER_SESSION_COOKIE = process.env.MANAGER_SESSION_COOKIE;
export const STAFF_SESSION_COOKIE = process.env.STAFF_SESSION_COOKIE;
export const USER_SESSION_COOKIE = process.env.USER_SESSION_COOKIE;
export const LIVE_CHAT_COOKIE = process.env.LIVE_CHAT_COOKIE || 'cshop_live_chat_token';
export const SESSION_DAYS = Number(process.env.SESSION_DAYS || 7);
export const MAX_RETURN_EXCHANGE_DAYS = Number(process.env.MAX_RETURN_EXCHANGE_DAYS || 7);

export const META_APP_ID = process.env.META_APP_ID || '';
export const META_APP_SECRET = process.env.META_APP_SECRET || '';
export const META_WEBHOOK_VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || '';
export const META_API_VERSION = process.env.META_API_VERSION || 'v21.0';
export const META_PAGE_ACCESS_TOKEN = process.env.META_PAGE_ACCESS_TOKEN || '';
export const META_WHATSAPP_TOKEN = process.env.META_WHATSAPP_TOKEN || '';
export const META_WHATSAPP_PHONE_ID = process.env.META_WHATSAPP_PHONE_ID || '';
export const META_INSTAGRAM_ACCESS_TOKEN = process.env.META_INSTAGRAM_ACCESS_TOKEN || '';

// Pathao Courier Logistics API
export const PATHAO_BASE_URL = (process.env.PATHAO_BASE_URL || 'https://api-hermes.pathao.com').replace(/\/+$/, '');
export const PATHAO_CLIENT_ID = (process.env.PATHAO_CLIENT_ID || '').trim();
export const PATHAO_CLIENT_SECRET = (process.env.PATHAO_CLIENT_SECRET || '').trim();
export const PATHAO_USERNAME = (process.env.PATHAO_USERNAME || '').trim();
export const PATHAO_PASSWORD = (process.env.PATHAO_PASSWORD || '').trim();
export const PATHAO_STORE_ID = (process.env.PATHAO_STORE_ID || '').trim();
export const PATHAO_WEBHOOK_SECRET = (process.env.PATHAO_WEBHOOK_SECRET || '').trim();

// Steadfast Courier Logistics API
export const STEADFAST_BASE_URL = (process.env.STEADFAST_BASE_URL || 'https://portal.packzy.com/api/v1').replace(/\/+$/, '');
export const STEADFAST_API_KEY = (process.env.STEADFAST_API_KEY || '').trim();
export const STEADFAST_SECRET_KEY = (process.env.STEADFAST_SECRET_KEY || '').trim();
export const STEADFAST_WEBHOOK_TOKEN = (process.env.STEADFAST_WEBHOOK_TOKEN || '').trim();

// PayStation Payment Gateway
export const PAYSTATION_BASE_URL = (process.env.PAYSTATION_BASE_URL || 'https://api.paystation.com.bd').replace(/\/+$/, '');
export const PAYSTATION_MERCHANT_ID = (process.env.PAYSTATION_MERCHANT_ID || '').trim();
export const PAYSTATION_PASSWORD = (process.env.PAYSTATION_PASSWORD || '').trim();
export const PAYSTATION_WEBHOOK_SECRET = (process.env.PAYSTATION_WEBHOOK_SECRET || '').trim();
