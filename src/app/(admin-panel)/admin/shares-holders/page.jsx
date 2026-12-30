'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  national_id: '',
  address: '',
  ownership_percentage: '',
  joined_date: '',
  status: 'active',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminShareholdersPage() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total_shareholders: 0, active_shareholders: 0, total_ownership: 0, total_invested: 0, total_withdrawn: 0, total_equity: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/admin/shares-holders?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load shareholders.');
      }
    } catch {
      toast.error('Network error while loading shareholders.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function openEdit(row) {
    setEditingId(row.id);
    setForm({
      full_name: row.full_name || '',
      email: row.email || '',
      phone: row.phone || '',
      national_id: row.national_id || '',
      address: row.address || '',
      ownership_percentage: row.ownership_percentage ?? '',
      joined_date: row.joined_date ? String(row.joined_date).slice(0, 10) : '',
      status: row.status || 'active',
      notes: row.notes || '',
    });
    setFormOpen(true);
  }

  function closeForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/shares-holders', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          ownership_percentage: Number(form.ownership_percentage || 0),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save shareholder.');
        return;
      }
      toast.success(json.message || (editingId ? 'Shareholder updated.' : 'Shareholder added.'));
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving shareholder.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(row) {
    if (!window.confirm(`Deactivate shareholder "${row.full_name}"?`)) return;
    try {
      const res = await fetch(`/api/admin/shares-holders?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not remove shareholder.');
        return;
      }
      toast.success('Shareholder removed.');
      load();
    } catch {
      toast.error('Network error while removing shareholder.');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Shareholders</h1>
          <p className="panel-subtitle">Manage owners, partners, ownership stakes, and equity totals.</p>
        </div>
        <button type="button" onClick={formOpen && !editingId ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen && !editingId ? 'Close' : '+ Add Shareholder'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Active shareholders</p>
          <p className="panel-stat-value">{Number(summary.active_shareholders || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Allocated ownership</p>
          <p className="panel-stat-value">{Number(summary.total_ownership || 0).toFixed(2)}%</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Total invested</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_invested)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Current equity balance</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_equity)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">{editingId ? 'Edit shareholder' : 'Add shareholder'}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Full name *</label>
              <input required type="text" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="Shareholder full name" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Phone</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Ownership %</label>
              <input type="number" step="0.01" min="0" max="100" value={form.ownership_percentage} onChange={(e) => setForm({ ...form, ownership_percentage: e.target.value })} placeholder="0 - 100" className="input-style" />
            </div>
            <div>
              <label className="panel-label">National ID</label>
              <input type="text" value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} placeholder="NID / Passport" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Joined date</label>
              <input type="date" value={form.joined_date} onChange={(e) => setForm({ ...form, joined_date: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-style">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="exited">Exited</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="panel-label">Address</label>
              <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Mailing address" className="input-style" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Update shareholder' : 'Save shareholder'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, code, email, phone..." className="input-style sm:max-w-xs" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="exited">Exited</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Shareholder</th>
              <th>Contact</th>
              <th>Shares</th>
              <th>Ownership</th>
              <th>Invested</th>
              <th>Withdrawn</th>
              <th>Profit Earned</th>
              <th>Equity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={10} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={10} className="panel-empty">No shareholders found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.full_name}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.shareholder_code}</div>
                  </td>
                  <td>
                    <div className="text-xs">{r.phone || '—'}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.email || ''}</div>
                  </td>
                  <td>{Number(r.total_shares || 0).toLocaleString()}</td>
                  <td>{Number(r.ownership_percentage || 0).toFixed(2)}%</td>
                  <td>{fmtMoney(r.total_invested)}</td>
                  <td>{fmtMoney(r.total_withdrawn)}</td>
                  <td>{fmtMoney(r.total_profit_earned)}</td>
                  <td className="font-medium">{fmtMoney(r.current_equity_balance)}</td>
                  <td><span className="panel-badge capitalize">{r.status}</span></td>
                  <td className="whitespace-nowrap">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Edit</button>
                      <button type="button" onClick={() => handleDelete(r)} className="text-xs text-rose-600 hover:underline cursor-pointer">Remove</button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
