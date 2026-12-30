'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';

const EMPTY = { name: '', website_url: '', description: '', sort_order: 0, is_featured: false, is_active: true };

export default function ManagerBrandsPage() {
  const fileInputRef = useRef(null);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/manager/brands?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(json.error || 'Could not load brands.');
      }
    } catch {
      setError('Network error while loading brands.');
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
    setEditingId(null);
    setFile(null);
    setForm(EMPTY);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFormOpen(false);
  }

  function openCreate() {
    setEditingId(null);
    setFile(null);
    setForm(EMPTY);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openEdit(b) {
    setEditingId(b.id);
    setFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setForm({
      name: b.name || '',
      website_url: b.website_url || '',
      description: b.description || '',
      sort_order: b.sort_order || 0,
      is_featured: Boolean(b.is_featured),
      is_active: Boolean(b.is_active),
    });
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = editingId ? `/api/manager/brands/${editingId}` : '/api/manager/brands';
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, sort_order: Number(form.sort_order || 0) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save brand.';
        setError(msg);
        toast.error(msg);
        return;
      }

      let msg = editingId ? 'Brand updated.' : 'Brand created.';
      if (file && json.data?.id) {
        const fd = new FormData();
        fd.append('file', file);
        const imgRes = await fetch(`/api/manager/brands/${json.data.id}/image`, { method: 'POST', body: fd });
        const imgJson = await imgRes.json().catch(() => ({}));
        msg += imgRes.ok && imgJson.ok ? ' Logo uploaded.' : ` (Logo: ${imgJson.error || 'upload failed'})`;
      }
      toast.success(msg);
      resetAndClose();
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Delete brand "${name}"?`)) return;
    setError('');
    const res = await fetch(`/api/manager/brands?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      const msg = json.error || 'Could not delete brand.';
      setError(msg);
      toast.error(msg);
      return;
    }
    toast.success('Brand deleted.');
    if (editingId === id) resetAndClose();
    load();
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Brands</h1>
          <p className="panel-subtitle">Create, edit, and organize product brands with logos.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search brands..."
            className="input-style min-w-0 sm:w-56"
          />
          <button type="button" onClick={openCreate} className="magic-btn-primary cursor-pointer">
            + Create brand
          </button>
        </div>
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}

      {formOpen ? (
        <form onSubmit={onSubmit} className="panel-card space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="panel-section-title">{editingId ? 'Edit brand' : 'New brand'}</h2>
            <button type="button" onClick={resetAndClose} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Brand name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Pran" className="input-style min-w-0" />
            </div>
            <div>
              <label className="panel-label">Website URL</label>
              <input value={form.website_url} onChange={(e) => setForm({ ...form, website_url: e.target.value })} placeholder="https://..." className="input-style min-w-0" />
            </div>
            <div>
              <label className="panel-label">Sort order</label>
              <input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} className="input-style min-w-0" />
            </div>
            <div className="md:col-span-3">
              <label className="panel-label">Description</label>
              <RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write brand description..." minHeight={96} />
            </div>
            <div className="md:col-span-3">
              <label className="panel-label">Logo image</label>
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
                {saving ? 'Saving...' : editingId ? 'Update brand' : 'Create brand'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Logo</th>
              <th>Name</th>
              <th>Slug</th>
              <th>Order</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No brands found.</td></tr>
            ) : (
              rows.map((b) => (
                <tr key={b.id}>
                  <td>
                    {b.logo_url ? (
                      <img src={b.logo_url} alt={b.name} className="h-9 w-9 rounded border border-[var(--border)] object-contain" />
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
                  </td>
                  <td className="font-medium">
                    {b.name}
                    {b.is_featured ? <span className="ml-2 text-xs text-[var(--primary)]">Featured</span> : null}
                  </td>
                  <td className="font-mono text-xs text-[var(--fg-muted)]">{b.slug}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{b.sort_order ?? 0}</td>
                  <td><span className="panel-badge">{b.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => openEdit(b)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => remove(b.id, b.name)} className="text-xs text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">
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
