'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminProductUnitsPage() {
  const [units, setUnits] = useState([]);
  const [form, setForm] = useState({ name: '', type: 'count' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/items/units');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setUnits(json.data || []);
      else setError(json.error || 'Could not load units.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/items/units', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create unit.'); return; }
    setNotice(`Created unit "${json.data.name}".`);
    setForm({ name: '', type: 'count' });
    load();
  }

  async function remove(id) {
    const res = await fetch(`/api/admin/items/units?id=${id}`, { method: 'DELETE' });
    if (res.ok) load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Product Units</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage product measurement units (id, name, slug, type) linked to products.</p>
        </div>
        <Link href="/admin/items" className="magic-btn-secondary">Back to Products</Link>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input required placeholder="Unit Name (e.g. Bottle) *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0" />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="input-style min-w-0">
          <option value="count">count</option>
          <option value="weight">weight</option>
          <option value="volume">volume</option>
          <option value="length">length</option>
          <option value="pack">pack</option>
          <option value="other">other</option>
        </select>
        <button type="submit" className="magic-btn-primary cursor-pointer">Create Unit</button>
      </form>

      <div className="magic-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Slug</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? <tr><td colSpan={4} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : units.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.name}</td>
                <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{u.slug}</td>
                <td className="px-4 py-3"><span className="magic-pill">{u.type}</span></td>
                <td className="px-4 py-3 text-right"><button type="button" onClick={() => remove(u.id)} className="text-xs text-rose-700 hover:underline cursor-pointer">Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
