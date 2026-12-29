import { Pool, type PoolClient, type PoolConfig, type QueryResult, type QueryResultRow } from 'pg';
import {
  SUPABASE_DATABASE,
  SUPABASE_HOST,
  SUPABASE_PASSWORD,
  SUPABASE_PORT,
  SUPABASE_USER,
} from './secret';

function buildPoolConfig(): PoolConfig {
  const useSsl = String(process.env.DATABASE_SSL || 'true').toLowerCase() !== 'false';
  const ssl = useSsl ? { rejectUnauthorized: false } : false;

  if (process.env.DATABASE_URL && !/YOUR_HOST|YOUR_PASSWORD/i.test(process.env.DATABASE_URL)) {
    return {
      connectionString: process.env.DATABASE_URL,
      ssl,
      max: Number(process.env.PG_POOL_MAX || 10),
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  return {
    host: SUPABASE_HOST,
    port: Number(SUPABASE_PORT || 5432),
    database: SUPABASE_DATABASE || 'postgres',
    user: SUPABASE_USER || 'postgres',
    password: SUPABASE_PASSWORD,
    ssl,
    max: Number(process.env.PG_POOL_MAX || 10),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

function getPool(): Pool {
  if (!globalThis.__cshopPgPool) {
    globalThis.__cshopPgPool = new Pool(buildPoolConfig());
    globalThis.__cshopPgPool.on('error', (err) => {
      console.error('[db] Unexpected idle client error:', err.message);
    });
  }
  return globalThis.__cshopPgPool;
}

export async function query<T extends QueryResultRow = Record<string, any>>(
  text: string,
  params: any[] = []
): Promise<QueryResult<T>> {
  return getPool().query<T>(text, params);
}

export async function withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function healthCheck(): Promise<Date | string | null> {
  const res = await query<{ now: Date | string }>('SELECT NOW() AS now');
  return res.rows[0]?.now || null;
}

const db = { query, withTransaction, healthCheck, getPool };
export default db;
