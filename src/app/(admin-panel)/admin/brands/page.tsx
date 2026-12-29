'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminBrandsPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: '', website_url: '', description: '', sort_order: 0, is_featured: false, is_active: true });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/brands${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load brands.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, [search]);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      // Step 1: Save brand data in DB FIRST
      const url = editingId ? `/api/admin/brands/${editingId}` : '/api/admin/brands';
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, sort_order: Number(form.sort_order || 0) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) { setError(json.error || 'Could not save brand.'); return; }

      // Step 2: Upload logo to Cloudinary AFTER data is saved
      let msg = editingId ? 'Brand updated.' : 'Brand created.';
      if (file && json.data?.id) {
        const fd = new FormData();
        fd.append('file', file);
        const imgRes = await fetch(`/api/admin/brands/${json.data.id}/image`, { method: 'POST', body: fd });
        const imgJson = await imgRes.json().catch(() => ({}));
        if (!imgRes.ok || !imgJson.ok) msg += ` (Logo upload warning: ${imgJson.error || 'failed'})`;
        else msg += ' Logo uploaded to Cloudinary.';
      }
      setNotice(msg);
      setEditingId(null);
      setFile(null);
      setForm({ name: '', website_url: '', description: '', sort_order: 0, is_featured: false, is_active: true });
      load();
    } finally { setSaving(false); }
  }

  async function remove(id) {
    const res = await fetch(`/api/admin/brands?id=${id}`, { method: 'DELETE' });
    if (res.ok) { setNotice('Brand deleted.'); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Brands</h1>
          <p className="text-sm text-[var(--fg-muted)]">Save brand details first, then logos upload automatically to Cloudinary.</p>
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search brands..." className="input-style min-w-0 sm:w-64" />
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{editingId ? 'Update Brand' : 'Create Brand'}</h2>
          {editingId ? <button type="button" onClick={() => { setEditingId(null); setFile(null); setForm({ name: '', website_url: '', description: '', sort_order: 0, is_featured: false, is_active: true }); }} className="text-xs text-[var(--fg-muted)] cursor-pointer hover:underline">Cancel</button> : null}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Brand Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Website URL" value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} className="input-style min-w-0" />
          <input type="number" placeholder="Sort Order" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="input-style min-w-0" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-style min-w-0 md:col-span-2" />
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="input-style min-w-0 text-xs" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-4 text-sm text-[var(--fg-muted)]">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />Featured</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Active</label>
          </div>
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">{saving ? 'Saving...' : editingId ? 'Update Brand' : 'Create Brand'}</button>
        </div>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Logo</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={5} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((b) => (
                <tr key={b.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-2.5">{b.logo_url ? <img src={b.logo_url} alt={b.name} className="h-9 w-9 rounded object-cover border border-[var(--border)]" /> : <span className="text-xs text-[var(--fg-subtle)]">—</span>}</td>
                  <td className="px-4 py-3 font-medium">{b.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{b.slug}</td>
                  <td className="px-4 py-3"><span className={`magic-pill ${b.is_active ? 'magic-pill-secondary' : ''}`}>{b.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button type="button" onClick={() => { setEditingId(b.id); setForm({ name: b.name, website_url: b.website_url || '', description: b.description || '', sort_order: b.sort_order || 0, is_featured: Boolean(b.is_featured), is_active: Boolean(b.is_active) }); }} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">Edit</button>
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
