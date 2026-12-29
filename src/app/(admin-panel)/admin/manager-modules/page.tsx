'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerModulesListPage() {
  const [modules, setModules] = useState([]);
  const [groups, setGroups] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (group) params.set('group', group);
      if (status) params.set('status', status);
      const qs = params.toString();

      const res = await fetch(`/api/admin/manager-modules${qs ? `?${qs}` : ''}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setModules(json.data || []);
        setGroups(json.meta?.groups || []);
        setPermissions(json.meta?.permissions || []);
      } else {
        setError(json.error || 'Could not load manager modules.');
      }
    } catch {
      setError('Network error while loading manager modules.');
    } finally {
      setLoading(false);
    }
  }, [search, group, status]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateModule(id, patch) {
    setBusyId(id);
    setNotice('');
    setError('');
    try {
      const res = await fetch('/api/admin/manager-modules', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Could not update manager module.');
        return;
      }
      setNotice(`Updated "${json.data.name}". Managers will see changes on next refresh.`);
      await load();
    } catch {
      setError('Network error while updating manager module.');
    } finally {
      setBusyId(null);
    }
  }

  const activeCount = modules.filter((m) => m.is_active).length;
  const inactiveCount = modules.length - activeCount;

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Manager Modules</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Modules fetched from the database. Link permissions or toggle visibility for the Manager sidebar and Ctrl+K search.
          </p>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary cursor-pointer shrink-0">
          Refresh
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="magic-pill">Total: {modules.length}</span>
        <span className="magic-pill magic-pill-secondary">Active: {activeCount}</span>
        <span className="magic-pill">Disabled: {inactiveCount}</span>
      </div>

      <div className="magic-card p-4 w-full">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code, group, or route..."
            className="input-style min-w-0 md:col-span-2"
          />
          <select value={group} onChange={(e) => setGroup(e.target.value)} className="input-style min-w-0">
            <option value="">All Groups</option>
            {groups.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
          <div className="flex gap-2">
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-style min-w-0 flex-1">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Disabled</option>
            </select>
            {search || group || status ? (
              <button
                type="button"
                onClick={() => { setSearch(''); setGroup(''); setStatus(''); }}
                className="magic-btn-secondary shrink-0 cursor-pointer"
              >
                Reset
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          {notice}
        </div>
      ) : null}

      <div className="magic-card overflow-hidden w-full">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase tracking-wide text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Group</th>
                <th className="px-4 py-3">Route Path</th>
                <th className="px-4 py-3">Sort</th>
                <th className="px-4 py-3">Linked Permission</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center">
                    <span className="loader loader-sm" />
                  </td>
                </tr>
              ) : modules.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-[var(--fg-muted)]">
                    No manager modules matched your filters.
                  </td>
                </tr>
              ) : (
                modules.map((m) => (
                  <tr key={m.id} className="hover:bg-[var(--surface-hover)]/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--fg)]">{m.name}</p>
                      <p className="text-[11px] font-mono text-[var(--fg-subtle)]">{m.code}</p>
                      {m.description ? (
                        <p className="text-xs text-[var(--fg-muted)] mt-0.5 line-clamp-1">{m.description}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-[var(--fg-muted)] whitespace-nowrap">{m.group_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)] whitespace-nowrap">{m.route_path}</td>
                    <td className="px-4 py-3 text-[var(--fg-muted)]">{m.sort_order}</td>
                    <td className="px-4 py-3">
                      <select
                        disabled={busyId === m.id}
                        value={m.permission_id || ''}
                        onChange={(e) => updateModule(m.id, { permission_id: e.target.value || null })}
                        className="input-style min-w-44 py-1.5 text-xs"
                      >
                        <option value="">Open to all managers</option>
                        {permissions.map((perm) => (
                          <option key={perm.id} value={perm.id}>{perm.code}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => updateModule(m.id, { is_active: !m.is_active })}
                        className={`cursor-pointer disabled:opacity-60 ${m.is_active ? 'magic-pill magic-pill-secondary' : 'magic-pill'}`}
                      >
                        {m.is_active ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
