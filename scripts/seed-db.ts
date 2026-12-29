import fs from 'fs';
import path from 'path';
import { Client, type ClientConfig } from 'pg';
import bcrypt from 'bcryptjs';

function loadEnv(): void {
  const envPath = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

function getClientConfig(): ClientConfig {
  const useSsl = String(process.env.DATABASE_SSL || 'true').toLowerCase() !== 'false';
  const ssl = useSsl ? { rejectUnauthorized: false } : false;
  if (process.env.DATABASE_URL && !/YOUR_HOST|YOUR_PASSWORD/i.test(process.env.DATABASE_URL)) {
    return { connectionString: process.env.DATABASE_URL, ssl };
  }
  return {
    host: process.env.SUPABASE_HOST,
    port: Number(process.env.SUPABASE_PORT || 5432),
    database: process.env.SUPABASE_DATABASE || 'postgres',
    user: process.env.SUPABASE_USER || 'postgres',
    password: process.env.SUPABASE_PASSWORD,
    ssl,
  };
}

async function main(): Promise<void> {
  loadEnv();
  const client = new Client(getClientConfig());
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@monihari.com').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';

  try {
    await client.connect();
    await client.query('BEGIN');

    const branchRes = await client.query<{ id: string }>(
      `INSERT INTO branches (code, name, slug, email, city, country, is_main, is_pos_enabled, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, TRUE, TRUE)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      ['HQ-01', 'Main Headquarters', 'main-headquarters', 'support@monihari.com', 'Mymensingh', 'Bangladesh']
    );
    let branchId: string | null = branchRes.rows[0]?.id || null;
    if (!branchId) {
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM branches WHERE slug = 'main-headquarters' AND deleted_at IS NULL LIMIT 1`
      );
      branchId = existing.rows[0]?.id || null;
    }

    await client.query(
      `INSERT INTO balances (code, name, account_type, branch_id, currency, is_default, is_active)
       VALUES ($1, $2, 'cash', $3, 'BDT', TRUE, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      ['CASH-MAIN', 'Main Cash Account', branchId]
    );

    const roleRes = await client.query<{ id: string }>(
      `SELECT id FROM admin_roles WHERE slug = 'super_admin' LIMIT 1`
    );
    const roleId = roleRes.rows[0]?.id;
    if (!roleId) throw new Error('super_admin role missing. Run scripts/setup-db.ts first.');

    const existingAdmin = await client.query<{ id: string }>(
      `SELECT id FROM admins WHERE LOWER(email) = $1 AND deleted_at IS NULL LIMIT 1`,
      [adminEmail]
    );
    if (existingAdmin.rowCount === 0) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      const inserted = await client.query<{ id: string }>(
        `INSERT INTO admins (role_id, employee_code, full_name, email, username, password, designation, is_super_admin, status, is_active, email_verified_at)
         VALUES ($1, 'ADM-0001', 'Super Admin', $2, 'superadmin', $3, 'Chief Administrator', TRUE, 'active', TRUE, NOW())
         RETURNING id`,
        [roleId, adminEmail, passwordHash]
      );
      if (branchId && inserted.rows[0]) {
        await client.query(
          `INSERT INTO admin_branches (admin_id, branch_id, is_primary)
           VALUES ($1, $2, TRUE) ON CONFLICT DO NOTHING`,
          [inserted.rows[0].id, branchId]
        );
      }
      console.log(`Seeded super admin: ${adminEmail}`);
    } else {
      console.log(`Super admin already exists: ${adminEmail}`);
    }

    await client.query('COMMIT');
    console.log('Database seed complete.');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end().catch(() => {});
  }
}

main().catch((err: Error) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
