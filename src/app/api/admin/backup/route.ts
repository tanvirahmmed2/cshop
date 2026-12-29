import { NextResponse } from 'next/server';
import { query } from '@/lib/database/db';
import { logAdminActivity, requireAdminPermission } from '@/lib/middlewares/admin';

function sqlEscapeValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (Array.isArray(val)) {
    const items = val.map((v) => `"${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`);
    return `'{${items.join(',')}}'`;
  }
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

function ident(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

export async function GET(request) {
  try {
    const auth = await requireAdminPermission('backups.manage');
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const download = searchParams.get('download') === '1';

    if (!download) {
      const [historyRes, tablesRes] = await Promise.all([
        query(
          `SELECT b.id, b.backup_code, b.backup_type, b.storage_provider, b.file_path, b.file_size_bytes,
                  b.status, b.error_message, b.triggered_by, a.full_name AS triggered_by_name, b.started_at, b.completed_at, b.created_at
           FROM backups b
           LEFT JOIN admins a ON a.id = b.triggered_by
           ORDER BY b.created_at DESC
           LIMIT 50`
        ),
        query(
          `SELECT table_name
           FROM information_schema.tables
           WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
           ORDER BY table_name ASC`
        ),
      ]);
      return NextResponse.json({
        ok: true,
        data: historyRes.rows,
        meta: { tables: tablesRes.rows.map((r) => r.table_name), tableCount: tablesRes.rowCount },
      });
    }

    const backupCode = `BKP-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}`;
    const filterTablesRaw = (searchParams.get('tables') || '').trim();
    const requestedTables = filterTablesRaw ? filterTablesRaw.split(',').map((t) => t.trim()).filter(Boolean) : null;

    const allTablesRes = await query(
      `SELECT table_name
       FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
       ORDER BY table_name ASC`
    );
    const validTables = allTablesRes.rows.map((r) => r.table_name);
    const selectedTables = requestedTables
      ? validTables.filter((t) => requestedTables.includes(t))
      : validTables;

    const lines = [
      `-- =============================================================================`,
      `-- Monihari / CShop Supabase PostgreSQL Backup`,
      `-- Backup Code: ${backupCode}`,
      `-- Generated At: ${new Date().toISOString()}`,
      `-- Tables Included: ${selectedTables.length}`,
      `-- Safe to execute inside Supabase SQL Editor`,
      `-- =============================================================================`,
      ``,
      `BEGIN;`,
      `SET session_replication_role = 'replica';`,
      ``,
    ];

    for (const table of selectedTables) {
      const colRes = await query(
        `SELECT column_name, is_generated
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = $1
         ORDER BY ordinal_position ASC`,
        [table]
      );
      const writableCols = colRes.rows
        .filter((c) => c.is_generated !== 'ALWAYS')
        .map((c) => c.column_name);
      if (writableCols.length === 0) continue;

      const dataRes = await query(`SELECT ${writableCols.map(ident).join(', ')} FROM public.${ident(table)}`);
      lines.push(`-- Table: public.${table} (${dataRes.rowCount} rows)`);
      if (dataRes.rowCount > 0) {
        const colList = writableCols.map(ident).join(', ');
        for (const row of dataRes.rows) {
          const valList = writableCols.map((c) => sqlEscapeValue(row[c])).join(', ');
          lines.push(`INSERT INTO public.${ident(table)} (${colList}) VALUES (${valList}) ON CONFLICT DO NOTHING;`);
        }
      }
      lines.push('');
    }

    lines.push(`SET session_replication_role = 'origin';`);
    lines.push(`COMMIT;`);
    lines.push(``);

    const sqlText = lines.join('\n');
    const bytes = Buffer.byteLength(sqlText, 'utf8');

    await query(
      `INSERT INTO backups (backup_code, backup_type, storage_provider, file_path, file_size_bytes, status, triggered_by, completed_at)
       VALUES ($1, $2, 'supabase_sql_download', $3, $4, 'completed', $5, NOW())`,
      [backupCode, requestedTables ? 'partial' : 'full', `${backupCode}.sql`, bytes, auth.admin.id]
    ).catch(() => {});

    await logAdminActivity({
      account: auth.admin,
      module: 'backup',
      action: 'download',
      entityType: 'backups',
      description: `Downloaded Supabase SQL backup ${backupCode} (${selectedTables.length} tables, ${bytes} bytes)`,
      request,
    });

    return new NextResponse(sqlText, {
      status: 200,
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${backupCode}.sql"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    if (err?.digest === 'HANGING_PROMISE_REJECTION' || String(err?.digest || '').startsWith('NEXT_')) throw err;
    console.error('[api/admin/backup:GET]', err.message);
    return NextResponse.json({ ok: false, error: 'Backup generation failed.' }, { status: 500 });
  }
}
