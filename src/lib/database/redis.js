import Redis from 'ioredis';

const memoryCache = globalThis.__cshopMemoryCache || new Map();
globalThis.__cshopMemoryCache = memoryCache;

let redisClient = globalThis.__cshopRedisClient || null;

function getRedisClient() {
  if (!process.env.REDIS_URL) return null;
  if (!redisClient) {
    redisClient = new Redis(process.env.REDIS_URL, {
      maxRetriesPerRequest: 2,
      lazyConnect: true,
      enableOfflineQueue: false,
    });
    redisClient.on('error', (err) => {
      console.warn('[redis] Connection error (using fallback):', err.message);
    });
    globalThis.__cshopRedisClient = redisClient;
  }
  return redisClient;
}

export async function cacheGet(key) {
  const client = getRedisClient();
  if (client) {
    try {
      const val = await client.get(key);
      return val ? JSON.parse(val) : null;
    } catch {
      // fall through to memory cache
    }
  }
  const entry = memoryCache.get(key);
  if (!entry) return null;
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
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return true;
    } catch {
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
      await client.del(key);
    } catch {
      // ignore
    }
  }
  memoryCache.delete(key);
}

export async function checkRateLimit(key, limit = 10, windowSeconds = 60) {
  const client = getRedisClient();
  if (client) {
    try {
      const count = await client.incr(key);
      if (count === 1) await client.expire(key, windowSeconds);
      return { allowed: count <= limit, remaining: Math.max(limit - count, 0), count };
    } catch {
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

const redis = { cacheGet, cacheSet, cacheDel, checkRateLimit };
export default redis;
