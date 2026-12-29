'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminActivityLogsPage() {
  const [rows, setRows] = useState([]);
  const [modules, setModules] = useState([]);
  const [panel, setPanel] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ panel, page: String(page), limit: '25' });
      if (moduleFilter) params.set('module', moduleFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/activity-logs?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(json.data || []);
        setModules(json.meta?.modules || []);
        setMeta({ total: json.meta?.total || 0, totalPages: json.meta?.totalPages || 1 });
      } else setError(json.error || 'Failed to load activity logs.');
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }, [panel, moduleFilter, search, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Activity Logs</h1>
          <p className="text-sm text-[var(--fg-muted)]">Unified audit trail of Admins, Managers, and Staff actions.</p>
        </div>
        <span className="magic-pill">Total: {meta.total}</span>
      </div>

      <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <select value={panel} onChange={(e) => { setPanel(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="all">All Panels (Admin / Manager / Staff)</option>
          <option value="admin">Admins Only</option>
          <option value="manager">Managers Only</option>
          <option value="staff">Staff Only</option>
        </select>
        <select value={moduleFilter} onChange={(e) => { setModuleFilter(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Modules</option>
          {modules.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search actor, action, module..." className="input-style min-w-0 md:col-span-2" />
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Panel</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Module / Action</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Details</th>
                <th className="px-4 py-3">IP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[var(--fg-muted)]">No activity logs found.</td></tr>
              ) : rows.map((r) => (
                <tr key={`${r.actor_panel}-${r.id}`} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-[var(--fg-muted)]">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-4 py-3"><span className={`magic-pill capitalize ${r.actor_panel === 'admin' ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>{r.actor_panel}</span></td>
                  <td className="px-4 py-3 font-medium">{r.actor_name || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.module} · {r.action}</td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{r.branch_name || 'All'}</td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{r.description || r.entity_type || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--fg-subtle)]">{r.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--fg-muted)]">Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}
