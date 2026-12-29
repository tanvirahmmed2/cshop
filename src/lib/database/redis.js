import fs from 'fs';
import Redis from 'ioredis';
const memoryCache = globalThis.__cshopMemoryCache || new Map();
globalThis.__cshopMemoryCache = memoryCache;
function normalizeCaCert(raw) {
    if (!raw)
        return undefined;
    const trimmed = String(raw).trim();
    if (!trimmed)
        return undefined;
    if (trimmed.includes('BEGIN CERTIFICATE')) {
        return trimmed.replace(/\\n/g, '\n');
    }
    try {
        if (fs.existsSync(trimmed)) {
            return fs.readFileSync(trimmed, 'utf8');
        }
    }
    catch {
        // ignore unreadable path
    }
    try {
        const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
        if (decoded.includes('BEGIN CERTIFICATE'))
            return decoded;
    }
    catch {
        // ignore invalid base64
    }
    return undefined;
}
function resolveRedisConfig() {
    const rawUrl = (process.env.REDIS_URL || process.env.AIVEN_REDIS_URI || '').trim();
    const aivenHost = (process.env.AIVEN_REDIS_HOST || '').trim();
    const rejectUnauthorized = String(process.env.REDIS_TLS_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false';
    const ca = normalizeCaCert(process.env.REDIS_CA_CERT);
    const envTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
    if (rawUrl) {
        const isPlaceholder = /your_|placeholder|example\.com/i.test(rawUrl);
        if (isPlaceholder)
            return null;
        const isTls = rawUrl.startsWith('rediss://') ||
            rawUrl.startsWith('valkeys://') ||
            envTls ||
            rawUrl.includes('aivencloud.com');
        const urlToUse = rawUrl.startsWith('valkeys://')
            ? rawUrl.replace(/^valkeys:\/\//, 'rediss://')
            : rawUrl.startsWith('valkey://')
                ? rawUrl.replace(/^valkey:\/\//, isTls ? 'rediss://' : 'redis://')
                : isTls && rawUrl.startsWith('redis://')
                    ? rawUrl.replace(/^redis:\/\//, 'rediss://')
                    : rawUrl;
        const options = {
            maxRetriesPerRequest: 2,
            enableReadyCheck: true,
            lazyConnect: true,
            enableOfflineQueue: false,
            connectTimeout: 8000,
            keepAlive: 15000,
            retryStrategy(times) {
                if (times > 5)
                    return null;
                return Math.min(times * 400, 3000);
            },
        };
        if (isTls) {
            options.tls = {
                rejectUnauthorized,
                ...(ca ? { ca } : {}),
            };
        }
        return { url: urlToUse, options, provider: urlToUse.includes('aivencloud.com') ? 'aiven' : 'redis', tls: isTls };
    }
    if (aivenHost) {
        const port = Number(process.env.AIVEN_REDIS_PORT || 25061);
        const username = (process.env.AIVEN_REDIS_USERNAME || 'default').trim();
        const password = (process.env.AIVEN_REDIS_PASSWORD || '').trim();
        const isTls = envTls || aivenHost.includes('aivencloud.com') || Boolean(ca);
        const options = {
            host: aivenHost,
            port,
            username,
            password,
            maxRetriesPerRequest: 2,
            enableReadyCheck: true,
            lazyConnect: true,
            enableOfflineQueue: false,
            connectTimeout: 8000,
            keepAlive: 15000,
            retryStrategy(times) {
                if (times > 5)
                    return null;
                return Math.min(times * 400, 3000);
            },
            ...(isTls ? { tls: { rejectUnauthorized, ...(ca ? { ca } : {}) } } : {}),
        };
        return { url: null, options, provider: aivenHost.includes('aivencloud.com') ? 'aiven' : 'redis', tls: isTls };
    }
    return null;
}
export function isRedisConfigured() {
    return Boolean(resolveRedisConfig());
}
export function getRedisClient() {
    const cfg = resolveRedisConfig();
    if (!cfg)
        return null;
    if (!globalThis.__cshopRedisClient) {
        const client = cfg.url ? new Redis(cfg.url, cfg.options) : new Redis(cfg.options);
        client.on('connect', () => {
            console.log(`[redis] Connected (${cfg.provider}, tls=${cfg.tls})`);
        });
        client.on('error', (err) => {
            console.warn('[redis] Connection error (using memory fallback):', err.message);
        });
        globalThis.__cshopRedisClient = client;
        globalThis.__cshopRedisMeta = { provider: cfg.provider, tls: cfg.tls };
    }
    return globalThis.__cshopRedisClient;
}
export function createRedisSubscriber() {
    const cfg = resolveRedisConfig();
    if (!cfg)
        return null;
    const subOptions = { ...cfg.options, enableOfflineQueue: true, maxRetriesPerRequest: null };
    const sub = cfg.url ? new Redis(cfg.url, subOptions) : new Redis(subOptions);
    sub.on('error', (err) => {
        console.warn('[redis-sub] Connection error:', err.message);
    });
    return sub;
}
export async function getRedisStatus() {
    const cfg = resolveRedisConfig();
    if (!cfg) {
        return {
            configured: false,
            provider: 'memory-fallback',
            tls: false,
            connected: false,
            mode: 'memory',
            latencyMs: null,
            error: 'REDIS_URL / AIVEN_REDIS_URI (or AIVEN_REDIS_HOST) is not configured in .env.',
        };
    }
    const client = getRedisClient();
    const start = Date.now();
    try {
        if (client.status === 'wait')
            await client.connect();
        const pong = await client.ping();
        return {
            configured: true,
            provider: cfg.provider,
            tls: cfg.tls,
            connected: pong === 'PONG',
            mode: 'redis',
            latencyMs: Date.now() - start,
            error: null,
        };
    }
    catch (err) {
        return {
            configured: true,
            provider: cfg.provider,
            tls: cfg.tls,
            connected: false,
            mode: 'memory-fallback',
            latencyMs: null,
            error: err.message,
        };
    }
}
export async function cacheGet(key) {
    const client = getRedisClient();
    if (client) {
        try {
            if (client.status === 'wait')
                await client.connect();
            const val = await client.get(key);
            return val ? JSON.parse(val) : null;
        }
        catch {
            // fall through to memory cache
        }
    }
    const entry = memoryCache.get(key);
    if (!entry)
        return null;
    if (entry.expiresAt && entry.expiresAt < Date.now()) {
        memoryCache.delete(key);
        return null;
    }
    return entry.value;
}
export async function cacheSet(key, value, ttlSeconds = 300) {
    const client = getRedisClient();
    if (client) {
        try {
            if (client.status === 'wait')
                await client.connect();
            await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
            return true;
        }
        catch {
            // fall through to memory cache
        }
    }
    memoryCache.set(key, {
        value,
        expiresAt: ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
    });
    return true;
}
export async function cacheDel(key) {
    const client = getRedisClient();
    if (client) {
        try {
            if (client.status === 'wait')
                await client.connect();
            await client.del(key);
        }
        catch {
            // ignore
        }
    }
    memoryCache.delete(key);
}
export async function redisPublish(channel, payload) {
    const client = getRedisClient();
    if (!client)
        return false;
    try {
        if (client.status === 'wait')
            await client.connect();
        await client.publish(channel, JSON.stringify(payload));
        return true;
    }
    catch (err) {
        console.warn('[redis] publish failed:', err.message);
        return false;
    }
}
export async function checkRateLimit(key, limit = 10, windowSeconds = 60) {
    const client = getRedisClient();
    if (client) {
        try {
            if (client.status === 'wait')
                await client.connect();
            const count = await client.incr(key);
            if (count === 1)
                await client.expire(key, windowSeconds);
            return { allowed: count <= limit, remaining: Math.max(limit - count, 0), count };
        }
        catch {
            // fall through to memory cache
        }
    }
    const now = Date.now();
    const entry = memoryCache.get(`rl:${key}`);
    if (!entry || entry.expiresAt < now) {
        memoryCache.set(`rl:${key}`, { value: 1, expiresAt: now + windowSeconds * 1000 });
        return { allowed: true, remaining: limit - 1, count: 1 };
    }
    entry.value += 1;
    return { allowed: entry.value <= limit, remaining: Math.max(limit - entry.value, 0), count: entry.value };
}
const redis = {
    isRedisConfigured,
    getRedisClient,
    createRedisSubscriber,
    getRedisStatus,
    cacheGet,
    cacheSet,
    cacheDel,
    redisPublish,
    checkRateLimit,
};
export default redis;
