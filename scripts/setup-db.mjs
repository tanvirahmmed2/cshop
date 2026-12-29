import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
function loadEnv() {
    const envPath = path.join(process.cwd(), '.env');
    if (!fs.existsSync(envPath))
        return;
    const content = fs.readFileSync(envPath, 'utf8');
    for (const line of content.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#'))
            continue;
        const eq = trimmed.indexOf('=');
        if (eq === -1)
            continue;
        const key = trimmed.slice(0, eq).trim();
        let val = trimmed.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
            val = val.slice(1, -1);
        }
        if (!(key in process.env)) {
            process.env[key] = val;
        }
    }
}
function getClientConfig() {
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
async function main() {
    loadEnv();
    const client = new Client(getClientConfig());
    try {
        console.log('Connecting to PostgreSQL / Supabase...');
        await client.connect();
        const files = ['schema/tables.psql'];
        for (const rel of files) {
            const full = path.join(process.cwd(), rel);
            if (!fs.existsSync(full)) {
                console.log(`Skipping missing file: ${rel}`);
                continue;
            }
            const sql = fs.readFileSync(full, 'utf8');
            console.log(`Running ${rel} (${sql.length} bytes)...`);
            await client.query(sql);
            console.log(`Completed ${rel}.`);
        }
        const res = await client.query(`SELECT COUNT(*)::int AS table_count
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`);
        console.log(`Total tables in public schema: ${res.rows[0]?.table_count ?? 0}`);
    }
    finally {
        await client.end().catch(() => { });
    }
}
main().catch((err) => {
    console.error('Database setup failed:', err.message);
    process.exit(1);
});
