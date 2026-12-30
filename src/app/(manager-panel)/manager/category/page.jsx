'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const EMPTY = { name: '', parent_id: '', description: '', sort_order: 0, is_featured: false, is_active: true };

export default function ManagerCategoriesPage() {
  const fileInputRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '25' });
      if (search.trim()) qs.set('search', search.trim());
      const [listRes, parentRes] = await Promise.all([
        fetch(`/api/manager/category?${qs.toString()}`),
        fetch('/api/manager/category?limit=200'),
      ]);
      const [listJson, parentJson] = await Promise.all([
        listRes.json().catch(() => ({})),
        parentRes.json().catch(() => ({})),
      ]);
      if (listRes.ok && listJson.ok) {
        setRows(Array.isArray(listJson.data) ? listJson.data : []);
        setTotalPages(listJson.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(listJson.error || 'Could not load categories.');
      }
      if (parentRes.ok && parentJson.ok) {
        setAllCategories(Array.isArray(parentJson.data) ? parentJson.data : []);
      }
    } catch {
      setError('Network error while loading categories.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(timer); };
  }, [load]);

  function resetAndClose() {
    setEditing(null);
    setFile(null);
    setForm(EMPTY);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFormOpen(false);
  }

  function openCreate() {
    setEditing(null);
    setFile(null);
    setForm(EMPTY);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openEdit(c) {
    setEditing(c);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm({
      name: c.name || '',
      parent_id: c.parent_id || '',
      description: c.description || '',
      sort_order: c.sort_order || 0,
      is_featured: Boolean(c.is_featured),
      is_active: Boolean(c.is_active),
    });
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = editing ? `/api/manager/category/${encodeURIComponent(editing.slug)}` : '/api/manager/category';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          parent_id: form.parent_id || null,
          sort_order: Number(form.sort_order || 0),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save category.';
        setError(msg);
        toast.error(msg);
        return;
      }

      let msg = editing ? 'Category updated.' : 'Category created.';
      if (file && json.data?.slug) {
        const fd = new FormData();
        fd.append('file', file);
        const imgRes = await fetch(`/api/manager/category/${encodeURIComponent(json.data.slug)}/image`, { method: 'POST', body: fd });
        const imgJson = await imgRes.json().catch(() => ({}));
        msg += imgRes.ok && imgJson.ok ? ' Image uploaded.' : ` (Image: ${imgJson.error || 'upload failed'})`;
      }
      toast.success(msg);
      resetAndClose();
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Delete category "${name}"?`)) return;
    setError('');
    const res = await fetch(`/api/manager/category?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      const msg = json.error || 'Could not delete category.';
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('Category deleted.');
    if (editing?.id === id) resetAndClose();
    load();
  }

  const parentOptions = allCategories.filter((c) => c.id !== editing?.id);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Categories</h1>
          <p className="panel-subtitle">Organize parent categories, subcategories, sort order, and images.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search categories..."
            className="input-style min-w-0 sm:w-56"
          />
          <button type="button" onClick={openCreate} className="magic-btn-primary cursor-pointer">
            + Create category
          </button>
        </div>
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}

      {formOpen ? (
        <form onSubmit={onSubmit} className="panel-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="panel-section-title">{editing ? 'Edit category' : 'New category'}</h2>
            <button type="button" onClick={resetAndClose} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Category name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Organic Oil" className="input-style min-w-0" />
            </div>
            <div>
              <label className="panel-label">Parent category</label>
              <select value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })} className="input-style min-w-0">
                <option value="">Top-level category</option>
                {parentOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent_name ? `${c.parent_name} › ${c.name}` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Sort order</label>
              <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="input-style min-w-0" />
            </div>
            <div className="md:col-span-3">
              <label className="panel-label">Description</label>
              <RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write category description..." minHeight={96} />
            </div>
            <div className="md:col-span-3">
              <label className="panel-label">Category image</label>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="input-style min-w-0 text-xs" />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-5 text-sm text-[var(--fg-muted)]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />
                Featured
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                Active
              </label>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={resetAndClose} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : editing ? 'Update category' : 'Create category'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Image</th>
              <th>Name</th>
              <th>Parent</th>
              <th>Slug</th>
              <th>Order</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No categories found.</td></tr>
            ) : (
              rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.image_url ? (
                      <img src={c.image_url} alt={c.name} className="h-9 w-9 rounded border border-[var(--border)] object-cover" />
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                  <td className="font-medium">
                    {c.name}
                    {c.is_featured ? <span className="ml-2 text-xs text-[var(--primary)]">Featured</span> : null}
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{c.parent_name || '—'}</td>
                  <td className="font-mono text-xs text-[var(--fg-muted)]">{c.slug}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{c.sort_order ?? 0}</td>
                  <td><span className="panel-badge">{c.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => openEdit(c)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => remove(c.id, c.name)} className="text-xs text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
