import type { Pool } from 'pg';
import type Redis from 'ioredis';
import type { Server as SocketIOServer } from 'socket.io';

export {};

declare global {
  var __cshopPgPool: Pool | undefined;
  var __cshopRedisClient: Redis | undefined;
  var __cshopRedisMeta: { provider: string; tls: boolean } | undefined;
  var __cshopMemoryCache: Map<string, { value: unknown; expiresAt: number | null }> | undefined;
  var __cshopIO: SocketIOServer | undefined;
  var __cshopInstanceId: string | undefined;
}
