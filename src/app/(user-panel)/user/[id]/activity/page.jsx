'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';

function UserActivityInner() {
  const [rows, setRows] = useState([]);
  const [modules, setModules] = useState([]);
  const [mod, setMod] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (mod) p.set('module', mod);
      const r = await fetch(`/api/user/activity?${p.toString()}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(j.data || []);
        setModules(j.meta?.modules || []);
        setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 });
      }
    } finally {
      setLoading(false);
    }
  }, [page, mod]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Activity Log</h1>
          <p className="panel-subtitle">History of actions performed on your account.</p>
        </div>
        <span className="panel-badge">Total: {meta.total}</span>
      </div>

      <div className="panel-card">
        <select value={mod} onChange={(e) => { setMod(e.target.value); setPage(1); }} className="input-style max-w-xs">
          <option value="">All Modules</option>
          {modules.map((m) => <option key={m} value={m} className="capitalize">{m}</option>)}
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Module</th>
              <th>Action</th>
              <th>Description</th>
              <th>IP Address</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="panel-empty">No activity records yet.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id}>
                <td><span className="panel-badge capitalize">{row.module || 'general'}</span></td>
                <td className="text-xs font-medium capitalize">{String(row.action || '').replaceAll('_', ' ')}</td>
                <td className="text-xs text-[var(--fg-muted)]">{row.description || row.entity_type || '—'}</td>
                <td className="font-mono text-xs">{row.ip_address || '—'}</td>
                <td className="text-xs text-[var(--fg-muted)]">{new Date(row.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span>Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}

export default function UserActivityPage() {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserActivityInner />
    </Suspense>
  );
}
