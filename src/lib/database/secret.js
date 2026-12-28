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

export const ADMIN_SESSION_COOKIE = process.env.ADMIN_SESSION_COOKIE;
export const MANAGER_SESSION_COOKIE = process.env.MANAGER_SESSION_COOKIE;
export const STAFF_SESSION_COOKIE = process.env.STAFF_SESSION_COOKIE;
export const USER_SESSION_COOKIE = process.env.USER_SESSION_COOKIE;
export const SESSION_DAYS = Number(process.env.SESSION_DAYS || 7);
