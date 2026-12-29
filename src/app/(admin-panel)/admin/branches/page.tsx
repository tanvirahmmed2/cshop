'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminBranchesPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ code: '', name: '', email: '', phone: '', address_line_1: '', city: '', is_main: false, is_pos_enabled: true, is_active: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/branches${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load branches.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, [search]);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const url = editingId ? `/api/admin/branches/${editingId}` : '/api/admin/branches';
    const method = editingId ? 'PATCH' : 'POST';
    const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Save failed.'); return; }
    setNotice(editingId ? 'Branch updated.' : 'Branch created.');
    setEditingId(null);
    setForm({ code: '', name: '', email: '', phone: '', address_line_1: '', city: '', is_main: false, is_pos_enabled: true, is_active: true });
    load();
  }

  function startEdit(b) {
    setEditingId(b.id);
    setForm({ code: b.code || '', name: b.name || '', email: b.email || '', phone: b.phone || '', address_line_1: b.address_line_1 || '', city: b.city || '', is_main: Boolean(b.is_main), is_pos_enabled: Boolean(b.is_pos_enabled), is_active: Boolean(b.is_active) });
  }

  async function remove(id) {
    const res = await fetch(`/api/admin/branches?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Delete failed.'); return; }
    setNotice('Branch deleted.');
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Branches</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage store branches for POS, stock, managers, and staff.</p>
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search branches..." className="input-style min-w-0 sm:w-64" />
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{editingId ? 'Update Branch' : 'Create Branch'}</h2>
          {editingId ? <button type="button" onClick={() => { setEditingId(null); setForm({ code: '', name: '', email: '', phone: '', address_line_1: '', city: '', is_main: false, is_pos_enabled: true, is_active: true }); }} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">Cancel Edit</button> : null}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Code (e.g. BR-01) *" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-style min-w-0" />
          <input required placeholder="Branch Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
          <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Address" value={form.address_line_1} onChange={(e) => setForm({ ...form, address_line_1: e.target.value })} className="input-style min-w-0" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4 text-sm text-[var(--fg-muted)]">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_main} onChange={(e) => setForm({ ...form, is_main: e.target.checked })} />Main Branch</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_pos_enabled} onChange={(e) => setForm({ ...form, is_pos_enabled: e.target.checked })} />POS Enabled</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Active</label>
          </div>
          <button type="submit" className="magic-btn-primary cursor-pointer">{editingId ? 'Save Changes' : 'Create Branch'}</button>
        </div>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Flags</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={6} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((b) => (
                <tr key={b.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-3 font-mono text-xs">{b.code}</td>
                  <td className="px-4 py-3 font-medium">{b.name}</td>
                  <td className="px-4 py-3 text-xs">{b.phone || '—'}<p className="text-[var(--fg-subtle)]">{b.email || ''}</p></td>
                  <td className="px-4 py-3 text-xs">{b.city || '—'}</td>
                  <td className="px-4 py-3 space-x-1">
                    {b.is_main ? <span className="magic-pill magic-pill-primary">Main</span> : null}
                    <span className={`magic-pill ${b.is_active ? 'magic-pill-secondary' : ''}`}>{b.is_active ? 'Active' : 'Inactive'}</span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button type="button" onClick={() => startEdit(b)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">Edit</button>
                    <button type="button" onClick={() => remove(b.id)} className="text-xs text-rose-700 hover:underline cursor-pointer">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
