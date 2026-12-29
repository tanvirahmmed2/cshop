'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminBackupPage() {
  const [history, setHistory] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/backup');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setHistory(json.data || []);
        setTables(json.meta?.tables || []);
      } else setError(json.error || 'Failed to load backups.');
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function downloadBackup() {
    setDownloading(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/backup?download=1');
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || 'Backup download failed.');
        return;
      }
      const disp = res.headers.get('content-disposition') || '';
      const match = disp.match(/filename="([^"]+)"/);
      const filename = match ? match[1] : `monihari-backup-${Date.now()}.sql`;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(`Downloaded ${filename} (ready for Supabase SQL Editor).`);
      load();
    } catch {
      setError('Download failed.');
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Database Backup</h1>
          <p className="text-sm text-[var(--fg-muted)]">Download a full Supabase-compatible PostgreSQL SQL dump of all {tables.length} public tables.</p>
        </div>
        <button type="button" onClick={downloadBackup} disabled={downloading} className="magic-btn-primary cursor-pointer disabled:opacity-60">
          {downloading ? 'Generating SQL...' : 'Download Supabase SQL Backup'}
        </button>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <div className="magic-card overflow-hidden">
        <div className="border-b border-[var(--border)] px-4 py-3 font-medium text-sm">Backup History</div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">File</th>
                <th className="px-4 py-3">Size</th>
                <th className="px-4 py-3">Triggered By</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr>
              ) : history.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[var(--fg-muted)]">No backups downloaded yet.</td></tr>
              ) : history.map((b) => (
                <tr key={b.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-3 font-mono text-xs">{b.backup_code}</td>
                  <td className="px-4 py-3 capitalize">{b.backup_type}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{b.file_path}</td>
                  <td className="px-4 py-3 text-xs">{b.file_size_bytes ? `${(Number(b.file_size_bytes) / 1024).toFixed(1)} KB` : '—'}</td>
                  <td className="px-4 py-3 text-xs">{b.triggered_by_name || 'System'}</td>
                  <td className="px-4 py-3"><span className="magic-pill magic-pill-secondary capitalize">{b.status}</span></td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{new Date(b.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
