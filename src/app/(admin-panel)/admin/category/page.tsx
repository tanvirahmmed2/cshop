'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminCategoryPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [editingSlug, setEditingSlug] = useState(null);
  const [form, setForm] = useState({ name: '', parent_id: '', description: '', sort_order: 0, is_featured: false, is_active: true });
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/category${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load categories.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, [search]);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const url = editingSlug ? `/api/admin/category/${editingSlug}` : '/api/admin/category';
      const res = await fetch(url, {
        method: editingSlug ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, parent_id: form.parent_id || null, sort_order: Number(form.sort_order || 0) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) { setError(json.error || 'Could not save category.'); return; }

      let msg = editingSlug ? 'Category updated.' : 'Category created.';
      if (file && json.data?.slug) {
        const fd = new FormData();
        fd.append('file', file);
        const imgRes = await fetch(`/api/admin/category/${json.data.slug}/image`, { method: 'POST', body: fd });
        const imgJson = await imgRes.json().catch(() => ({}));
        if (!imgRes.ok || !imgJson.ok) msg += ` (Image upload warning: ${imgJson.error || 'failed'})`;
        else msg += ' Image uploaded to Cloudinary.';
      }
      setNotice(msg);
      setEditingSlug(null);
      setFile(null);
      setForm({ name: '', parent_id: '', description: '', sort_order: 0, is_featured: false, is_active: true });
      load();
    } finally { setSaving(false); }
  }

  async function remove(id) {
    const res = await fetch(`/api/admin/category?id=${id}`, { method: 'DELETE' });
    if (res.ok) { setNotice('Category deleted.'); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Categories</h1>
          <p className="text-sm text-[var(--fg-muted)]">Save category data first, then images upload to Cloudinary.</p>
        </div>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories..." className="input-style min-w-0 sm:w-64" />
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{editingSlug ? 'Update Category' : 'Create Category'}</h2>
          {editingSlug ? <button type="button" onClick={() => { setEditingSlug(null); setFile(null); setForm({ name: '', parent_id: '', description: '', sort_order: 0, is_featured: false, is_active: true }); }} className="text-xs text-[var(--fg-muted)] cursor-pointer hover:underline">Cancel</button> : null}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Category Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0" />
          <select value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className="input-style min-w-0">
            <option value="">Top-Level Category</option>
            {rows.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input type="number" placeholder="Sort Order" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="input-style min-w-0" />
          <input placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="input-style min-w-0 md:col-span-2" />
          <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="input-style min-w-0 text-xs" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-4 text-sm text-[var(--fg-muted)]">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />Featured</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Active</label>
          </div>
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">{saving ? 'Saving...' : editingSlug ? 'Update Category' : 'Create Category'}</button>
        </div>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Parent</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={6} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((c) => (
                <tr key={c.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-2.5">{c.image_url ? <img src={c.image_url} alt={c.name} className="h-9 w-9 rounded object-cover border border-[var(--border)]" /> : <span className="text-xs text-[var(--fg-subtle)]">—</span>}</td>
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{c.parent_name || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{c.slug}</td>
                  <td className="px-4 py-3"><span className={`magic-pill ${c.is_active ? 'magic-pill-secondary' : ''}`}>{c.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button type="button" onClick={() => { setEditingSlug(c.slug); setForm({ name: c.name, parent_id: c.parent_id || '', description: c.description || '', sort_order: c.sort_order || 0, is_featured: Boolean(c.is_featured), is_active: Boolean(c.is_active) }); }} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">Edit</button>
                    <button type="button" onClick={() => remove(c.id)} className="text-xs text-rose-700 hover:underline cursor-pointer">Delete</button>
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
