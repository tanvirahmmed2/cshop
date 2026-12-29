'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminModulesPage() {
  const [panel, setPanel] = useState('admin');
  const [modules, setModules] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/modules?panel=${panel}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setModules(json.data || []);
        setPermissions(json.meta?.permissions || []);
      } else {
        setError(json.error || 'Could not load modules.');
      }
    } catch {
      setError('Network error.');
    } finally {
      setLoading(false);
    }
  }, [panel]);

  useEffect(() => {
    load();
  }, [load]);

  async function updateModule(id, patch) {
    setNotice('');
    setError('');
    const res = await fetch('/api/admin/modules', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ panel, id, ...patch }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      setError(json.error || 'Update failed.');
      return;
    }
    setNotice(`Updated "${json.data.name}". Refresh to update sidebar links.`);
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Panel Modules & Permissions</h1>
          <p className="text-sm text-[var(--fg-muted)]">Control active modules and their linked permissions for Admin, Manager, and Staff sidebars.</p>
        </div>
        <Link href="/admin/modules/new" className="magic-btn-primary">+ Add Module</Link>
      </div>

      <div className="flex gap-2">
        {['admin', 'manager', 'staff'].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPanel(p)}
            className={`cursor-pointer capitalize ${panel === p ? 'magic-btn-primary' : 'magic-btn-secondary'}`}
          >
            {p} Modules
          </button>
        ))}
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div> : null}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase tracking-wide text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Group</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Linked Permission</th>
                <th className="px-4 py-3">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr>
              ) : modules.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-[var(--fg-muted)]">No modules found.</td></tr>
              ) : (
                modules.map((m) => (
                  <tr key={m.id} className="hover:bg-[var(--surface-hover)]/60">
                    <td className="px-4 py-3 font-medium">{m.name}<p className="text-[11px] text-[var(--fg-subtle)]">{m.code}</p></td>
                    <td className="px-4 py-3">{m.group_name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{m.route_path}</td>
                    <td className="px-4 py-3">
                      <select
                        value={m.permission_id || ''}
                        onChange={(e) => updateModule(m.id, { permission_id: e.target.value || null })}
                        className="input-style min-w-44 py-1.5 text-xs"
                      >
                        <option value="">Open to panel (no permission)</option>
                        {permissions.map((perm) => (
                          <option key={perm.id} value={perm.id}>{perm.code}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => updateModule(m.id, { is_active: !m.is_active })}
                        className={`cursor-pointer ${m.is_active ? 'magic-pill magic-pill-secondary' : 'magic-pill'}`}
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
