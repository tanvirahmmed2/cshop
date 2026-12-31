'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  branch_id: '',
  balance_id: '',
  currency: 'BDT',
  opening_balance: '0',
  current_balance: '0',
  is_active: true,
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminBranchBalancesPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [balances, setBalances] = useState([]);
  const [summary, setSummary] = useState({ total_branches: 0, active_branches: 0, total_balance: 0, total_opening: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferring, setTransferring] = useState(false);
  const [transferForm, setTransferForm] = useState({ from_balance_id: '', to_branch_balance_id: '', amount: '', notes: '' });
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/admin/branch-balances?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load branch balances.');
      }
    } catch {
      toast.error('Network error while loading branch balances.');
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
      branch_id: row.branch_id || '',
      balance_id: row.balance_id || '',
      currency: row.currency || 'BDT',
      opening_balance: String(row.opening_balance ?? 0),
      current_balance: String(row.current_balance ?? 0),
      is_active: row.is_active !== false,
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
      const payload = editingId
        ? {
            id: editingId,
            balance_id: form.balance_id || null,
            current_balance: Number(form.current_balance || 0),
            is_active: form.is_active,
          }
        : {
            branch_id: form.branch_id,
            balance_id: form.balance_id || null,
            currency: form.currency,
            opening_balance: Number(form.opening_balance || 0),
            is_active: form.is_active,
          };
      const res = await fetch('/api/admin/branch-balances', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save branch balance.');
        return;
      }
      toast.success(json.message || 'Branch balance saved.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving branch balance.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTransfer(e) {
    e.preventDefault();
    setTransferring(true);
    try {
      const res = await fetch('/api/admin/branch-balances/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from_balance_id: transferForm.from_balance_id,
          to_branch_balance_id: transferForm.to_branch_balance_id,
          amount: Number(transferForm.amount),
          notes: transferForm.notes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Transfer failed.');
        return;
      }
      toast.success(json.message || 'Transfer completed.');
      setTransferForm({ from_balance_id: '', to_branch_balance_id: '', amount: '', notes: '' });
      setTransferOpen(false);
      load();
    } catch {
      toast.error('Network error while transferring.');
    } finally {
      setTransferring(false);
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Branch Balances</h1>
          <p className="panel-subtitle">Per-branch operating cash accounts linked to optional central accounts.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setTransferOpen((v) => !v)} className="magic-btn-secondary cursor-pointer">
            {transferOpen ? 'Close Transfer' : 'Transfer Central → Branch'}
          </button>
          <button type="button" onClick={formOpen && !editingId ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
            {formOpen && !editingId ? 'Close' : '+ New Branch Balance'}
          </button>
        </div>
      </div>

      {transferOpen ? (
        <form onSubmit={handleTransfer} className="panel-card space-y-3">
          <h2 className="text-sm font-medium border-b border-[var(--border)] pb-2">Transfer Cash: Central Balance → Branch Balance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">From Central Account *</label>
              <select required value={transferForm.from_balance_id} onChange={(e) => setTransferForm({ ...transferForm, from_balance_id: e.target.value })} className="input-style">
                <option value="">Select central</option>
                {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.currency})</option>)}
              </select>
            </div>
            <div>
              <label className="panel-label">To Branch Balance *</label>
              <select required value={transferForm.to_branch_balance_id} onChange={(e) => setTransferForm({ ...transferForm, to_branch_balance_id: e.target.value })} className="input-style">
                <option value="">Select branch balance</option>
                {rows.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.branch_name} · {r.currency} ({fmtMoney(r.current_balance)})</option>)}
              </select>
            </div>
            <div>
              <label className="panel-label">Amount (৳) *</label>
              <input required type="number" min="0.01" step="0.01" value={transferForm.amount} onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Notes</label>
              <input type="text" value={transferForm.notes} onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })} placeholder="Optional note" className="input-style" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTransferOpen(false)} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={transferring} className="magic-btn-primary cursor-pointer disabled:opacity-50">
              {transferring ? 'Transferring...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total branch accounts</p>
          <p className="panel-stat-value">{Number(summary.total_branches || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Active</p>
          <p className="panel-stat-value">{Number(summary.active_branches || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Opening total</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_opening)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Current active total</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_balance)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">{editingId ? 'Edit branch balance' : 'Create branch balance'}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Branch *</label>
              <select required disabled={Boolean(editingId)} value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style disabled:opacity-60">
                <option value="">Select branch</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Linked central account</label>
              <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                <option value="">None</option>
                {balances.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Currency</label>
              <input required disabled={Boolean(editingId)} type="text" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="input-style disabled:opacity-60" />
            </div>
            {editingId ? (
              <div>
                <label className="panel-label">Current balance (৳)</label>
                <input type="number" step="0.01" value={form.current_balance} onChange={(e) => setForm({ ...form, current_balance: e.target.value })} className="input-style" />
              </div>
            ) : (
              <div>
                <label className="panel-label">Opening balance (৳)</label>
                <input type="number" step="0.01" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className="input-style" />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              <span>Active</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : editingId ? 'Update balance' : 'Save balance'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search branch, code, currency..." className="input-style sm:max-w-xs" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-36">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Branch</th>
              <th>Central Account</th>
              <th>Currency</th>
              <th>Opening</th>
              <th>Current</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No branch balances found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.branch_name || '—'}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.branch_code || ''}</div>
                  </td>
                  <td>{r.balance_name ? `${r.balance_name} (${r.balance_code})` : '—'}</td>
                  <td>{r.currency}</td>
                  <td>{fmtMoney(r.opening_balance)}</td>
                  <td className="font-medium text-[var(--primary)]">{fmtMoney(r.current_balance)}</td>
                  <td><span className="panel-badge">{r.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button type="button" onClick={() => openEdit(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Edit</button>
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
