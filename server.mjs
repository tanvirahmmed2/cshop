import http from 'http';
import fs from 'fs';
import path from 'path';
import next from 'next';
import { Server as SocketIOServer } from 'socket.io';
import Redis from 'ioredis';
const STOCK_CHANNEL = 'cshop:stock:updated';
const INSTANCE_ID = `srv-${process.pid}-${Date.now().toString(36)}`;
function loadDotEnv() {
    const envPath = path.join(process.cwd(), '.env');
    if (!fs.existsSync(envPath))
        return;
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#'))
            continue;
        const eq = trimmed.indexOf('=');
        if (eq <= 0)
            continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) {
            process.env[key] = val;
        }
    }
}
function normalizeCaCert(raw) {
    if (!raw)
        return undefined;
    const trimmed = String(raw).trim();
    if (!trimmed)
        return undefined;
    if (trimmed.includes('BEGIN CERTIFICATE'))
        return trimmed.replace(/\\n/g, '\n');
    try {
        if (fs.existsSync(trimmed))
            return fs.readFileSync(trimmed, 'utf8');
    }
    catch {
        // ignore
    }
    try {
        const decoded = Buffer.from(trimmed, 'base64').toString('utf8');
        if (decoded.includes('BEGIN CERTIFICATE'))
            return decoded;
    }
    catch {
        // ignore
    }
    return undefined;
}
function attachRedisSubscriber(io) {
    const rawUrl = (process.env.REDIS_URL || process.env.AIVEN_REDIS_URI || '').trim();
    const aivenHost = (process.env.AIVEN_REDIS_HOST || '').trim();
    if (!rawUrl && !aivenHost) {
        console.log('[socket] Running without Redis pub/sub (REDIS_URL / AIVEN_REDIS_URI not set).');
        return;
    }
    if (rawUrl && /your_|placeholder|example\.com/i.test(rawUrl))
        return;
    const rejectUnauthorized = String(process.env.REDIS_TLS_REJECT_UNAUTHORIZED || 'true').toLowerCase() !== 'false';
    const ca = normalizeCaCert(process.env.REDIS_CA_CERT);
    const envTls = String(process.env.REDIS_TLS || '').toLowerCase() === 'true';
    let sub;
    if (rawUrl) {
        const isTls = rawUrl.startsWith('rediss://') ||
            rawUrl.startsWith('valkeys://') ||
            envTls ||
            rawUrl.includes('aivencloud.com');
        const url = rawUrl.startsWith('valkeys://')
            ? rawUrl.replace(/^valkeys:\/\//, 'rediss://')
            : rawUrl.startsWith('valkey://')
                ? rawUrl.replace(/^valkey:\/\//, isTls ? 'rediss://' : 'redis://')
                : isTls && rawUrl.startsWith('redis://')
                    ? rawUrl.replace(/^redis:\/\//, 'rediss://')
                    : rawUrl;
        sub = new Redis(url, {
            enableOfflineQueue: true,
            maxRetriesPerRequest: null,
            connectTimeout: 8000,
            ...(isTls ? { tls: { rejectUnauthorized, ...(ca ? { ca } : {}) } } : {}),
        });
    }
    else {
        const isTls = envTls || aivenHost.includes('aivencloud.com') || Boolean(ca);
        sub = new Redis({
            host: aivenHost,
            port: Number(process.env.AIVEN_REDIS_PORT || 25061),
            username: (process.env.AIVEN_REDIS_USERNAME || 'default').trim(),
            password: (process.env.AIVEN_REDIS_PASSWORD || '').trim(),
            enableOfflineQueue: true,
            maxRetriesPerRequest: null,
            connectTimeout: 8000,
            ...(isTls ? { tls: { rejectUnauthorized, ...(ca ? { ca } : {}) } } : {}),
        });
    }
    sub.on('error', (err) => {
        console.warn('[socket-redis] error:', err.message);
    });
    sub.on('ready', () => {
        sub.subscribe(STOCK_CHANNEL).then(() => {
            console.log(`[socket-redis] Subscribed to ${STOCK_CHANNEL}`);
        }).catch((err) => console.warn('[socket-redis] subscribe failed:', err.message));
    });
    sub.on('message', (channel, message) => {
        if (channel !== STOCK_CHANNEL)
            return;
        try {
            const payload = JSON.parse(message);
            if (payload?.meta?._origin === INSTANCE_ID)
                return;
            io.to('stock:all').emit('stock:updated', payload);
            if (payload?.branchId)
                io.to(`branch:${payload.branchId}`).emit('stock:updated', payload);
            if (payload?.productId)
                io.to(`product:${payload.productId}`).emit('stock:updated', payload);
        }
        catch {
            // ignore malformed messages
        }
    });
}
loadDotEnv();
const dev = !process.argv.includes('--prod') && process.env.NODE_ENV !== 'production';
const hostname = process.env.HOST || '0.0.0.0';
const port = Number(process.env.PORT || 3000);
const app = next({ dev, hostname: 'localhost', port });
const handle = app.getRequestHandler();
app.prepare().then(() => {
    const server = http.createServer((req, res) => {
        handle(req, res);
    });
    const configuredOrigin = (process.env.NEXT_PUBLIC_SITE_URL || '').trim().replace(/\/+$/, '');
    const io = new SocketIOServer(server, {
        path: '/socket.io',
        cors: {
            origin: (origin, callback) => {
                if (!origin)
                    return callback(null, true);
                const clean = origin.replace(/\/+$/, '');
                if (!configuredOrigin || clean === configuredOrigin)
                    return callback(null, true);
                if (dev && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(clean)) {
                    return callback(null, true);
                }
                return callback(null, false);
            },
            methods: ['GET', 'POST'],
            credentials: true,
        },
        transports: ['polling', 'websocket'],
    });
    globalThis.__cshopIO = io;
    globalThis.__cshopInstanceId = INSTANCE_ID;
    io.on('connection', (socket) => {
        socket.on('stock:subscribe', ({ branchId, productId, scope } = {}) => {
            if (scope === 'all')
                socket.join('stock:all');
            if (branchId && typeof branchId === 'string')
                socket.join(`branch:${branchId}`);
            if (productId && typeof productId === 'string')
                socket.join(`product:${productId}`);
        });
        socket.on('stock:unsubscribe', ({ branchId, productId, scope } = {}) => {
            if (scope === 'all')
                socket.leave('stock:all');
            if (branchId && typeof branchId === 'string')
                socket.leave(`branch:${branchId}`);
            if (productId && typeof productId === 'string')
                socket.leave(`product:${productId}`);
        });
    });
    attachRedisSubscriber(io);
    server.listen(port, hostname, () => {
        console.log(`> Ready on http://localhost:${port} (mode=${dev ? 'dev' : 'production'}, socket.io=/socket.io)`);
    });
}).catch((err) => {
    console.error('[server] Failed to start:', err);
    process.exit(1);
});
