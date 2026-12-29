'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const EMPTY = { name: '', phone: '' };

export default function ManagerCustomersPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/manager/customers?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(json.error || 'Could not load customers.');
      }
    } catch {
      setError('Network error while loading customers.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) load();
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const url = editingId ? `/api/manager/customers/${editingId}` : '/api/manager/customers';
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save customer.';
        setError(msg);
        toast.error(msg);
        return;
      }
      const okMsg = editingId ? 'Customer updated.' : 'Customer added.';
      setNotice(okMsg);
      toast.success(okMsg);
      resetForm();
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Delete customer "${name}"?`)) return;
    setError('');
    const res = await fetch(`/api/manager/customers/${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      const msg = json.error || 'Could not delete customer.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setNotice('Customer deleted.');
    toast.success('Customer deleted.');
    if (editingId === id) resetForm();
    load();
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Customers</h1>
          <p className="panel-subtitle">Manage walk-in and registered customers.</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          placeholder="Search name or phone..."
          className="input-style min-w-0 sm:w-64"
        />
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}
      {notice ? <div className="panel-alert-success">{notice}</div> : null}

      <form onSubmit={onSubmit} className="panel-card space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="panel-section-title">{editingId ? 'Edit customer' : 'New customer'}</h2>
          {editingId ? (
            <button type="button" onClick={resetForm} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">
              Cancel
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="panel-label">Full name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Customer name" className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Phone *</label>
            <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" className="input-style min-w-0" />
          </div>
          <div>
            <button type="submit" disabled={saving} className="magic-btn-primary w-full sm:w-auto cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Update customer' : 'Add customer'}
            </button>
          </div>
        </div>
      </form>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Linked user</th>
              <th>Orders</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={5} className="panel-empty">No customers found.</td></tr>
            ) : (
              rows.map((c) => (
                <tr key={c.id}>
                  <td className="font-medium">
                    <Link href={`/manager/customers/${c.id}`} className="hover:text-[var(--primary)] hover:underline">
                      {c.name}
                    </Link>
                  </td>
                  <td className="font-mono text-xs text-[var(--fg-muted)]">{c.phone}</td>
                  <td className="text-xs text-[var(--fg-muted)]">
                    {c.user_id ? (c.user_email || c.user_name || 'Linked') : 'Walk-in'}
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{c.total_orders ?? 0}</td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <Link href={`/manager/customers/${c.id}`} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] hover:underline">
                      View
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(c.id);
                        setForm({ name: c.name || '', phone: c.phone || '' });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="text-xs text-[var(--primary)] hover:underline cursor-pointer"
                    >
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
