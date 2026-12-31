'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  code: '',
  name: '',
  account_type: 'cash',
  currency: 'BDT',
  account_holder_name: '',
  account_number: '',
  bank_name: '',
  routing_number: '',
  opening_balance: '0',
  current_balance: '0',
  is_default: false,
  is_active: true,
  is_manager_allowed: false,
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminBalancesPage() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total_accounts: 0, active_accounts: 0, total_balance: 0, total_opening: 0, total_branch_balance: 0, combined_company_balance: 0, wallets: { total_invested: 0, total_profit_earned: 0, total_withdrawn: 0, total_wallet_balance: 0 } });
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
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
      if (typeFilter) qs.set('account_type', typeFilter);
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/admin/balances?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load balances.');
      }
    } catch {
      toast.error('Network error while loading balances.');
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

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
      code: row.code || '',
      name: row.name || '',
      account_type: row.account_type || 'cash',
      currency: row.currency || 'BDT',
      account_holder_name: row.account_holder_name || '',
      account_number: row.account_number || '',
      bank_name: row.bank_name || '',
      routing_number: row.routing_number || '',
      opening_balance: String(row.opening_balance ?? 0),
      current_balance: String(row.current_balance ?? 0),
      is_default: Boolean(row.is_default),
      is_active: row.is_active !== false,
      is_manager_allowed: Boolean(row.is_manager_allowed),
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
      const payload = editingId
        ? {
            id: editingId,
            name: form.name,
            account_type: form.account_type,
            currency: form.currency,
            account_holder_name: form.account_holder_name,
            account_number: form.account_number,
            bank_name: form.bank_name,
            routing_number: form.routing_number,
            current_balance: Number(form.current_balance || 0),
            is_default: form.is_default,
            is_active: form.is_active,
            is_manager_allowed: form.is_manager_allowed,
            notes: form.notes,
          }
        : {
            code: form.code,
            name: form.name,
            account_type: form.account_type,
            currency: form.currency,
            account_holder_name: form.account_holder_name,
            account_number: form.account_number,
            bank_name: form.bank_name,
            routing_number: form.routing_number,
            opening_balance: Number(form.opening_balance || 0),
            is_default: form.is_default,
            is_active: form.is_active,
            is_manager_allowed: form.is_manager_allowed,
            notes: form.notes,
          };
      const res = await fetch('/api/admin/balances', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save balance account.');
        return;
      }
      toast.success(json.message || 'Balance account saved.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving account.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row) {
    try {
      const res = await fetch('/api/admin/balances', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, is_active: !row.is_active }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update status.');
        return;
      }
      toast.success(`Account ${row.is_active ? 'deactivated' : 'activated'}.`);
      load();
    } catch {
      toast.error('Network error while updating status.');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Balances</h1>
          <p className="panel-subtitle">Central company cash, bank, mobile banking, gateway, and reserve accounts.</p>
        </div>
        <button type="button" onClick={formOpen && !editingId ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen && !editingId ? 'Close' : '+ New Account'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Central active balance</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_balance)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Branch active balance</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_branch_balance)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Combined company balance</p>
          <p className="panel-stat-value text-[var(--secondary)]">{fmtMoney(summary.combined_company_balance)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Shareholder wallets total</p>
          <p className="panel-stat-value">{fmtMoney(summary.wallets?.total_wallet_balance)}</p>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">
            Cap {fmtMoney(summary.wallets?.total_invested)} · Profit {fmtMoney(summary.wallets?.total_profit_earned)}
          </p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">{editingId ? 'Edit balance account' : 'Create balance account'}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Code *</label>
              <input required disabled={Boolean(editingId)} type="text" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. BANK-DBBL" className="input-style disabled:opacity-60" />
            </div>
            <div>
              <label className="panel-label">Account name *</label>
              <input required type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. DBBL Corporate" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Type</label>
              <select value={form.account_type} onChange={(e) => setForm({ ...form, account_type: e.target.value })} className="input-style">
                <option value="cash">Cash</option>
                <option value="bank">Bank</option>
                <option value="mobile_banking">Mobile Banking</option>
                <option value="payment_gateway">Payment Gateway</option>
                <option value="reserve">Reserve</option>
                <option value="equity">Equity</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Currency</label>
              <input type="text" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Account holder</label>
              <input type="text" value={form.account_holder_name} onChange={(e) => setForm({ ...form, account_holder_name: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Account number</label>
              <input type="text" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Bank name</label>
              <input type="text" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Routing number</label>
              <input type="text" value={form.routing_number} onChange={(e) => setForm({ ...form, routing_number: e.target.value })} className="input-style" />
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
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" className="input-style" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} />
                <span>Default account</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
                <span>Active</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.is_manager_allowed} onChange={(e) => setForm({ ...form, is_manager_allowed: e.target.checked })} />
                <span>Allow Manager Expenses</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : editingId ? 'Update account' : 'Save account'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, name, bank, account #..." className="input-style sm:max-w-xs" />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-style sm:w-44">
            <option value="">All types</option>
            <option value="cash">Cash</option>
            <option value="bank">Bank</option>
            <option value="mobile_banking">Mobile Banking</option>
            <option value="payment_gateway">Payment Gateway</option>
            <option value="reserve">Reserve</option>
            <option value="equity">Equity</option>
          </select>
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
              <th>Account</th>
              <th>Type</th>
              <th>Bank / Details</th>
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
              <tr><td colSpan={7} className="panel-empty">No balance accounts found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium flex items-center gap-2">
                      <span>{r.name}</span>
                      {r.is_default ? <span className="panel-badge">Default</span> : null}
                      {r.is_manager_allowed ? <span className="text-[10px] rounded border border-[var(--border)] px-1.5 py-0.5 text-[var(--fg-muted)]">Manager Expense</span> : null}
                    </div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.code} · {r.currency}</div>
                  </td>
                  <td className="capitalize">{labelize(r.account_type)}</td>
                  <td>
                    <div className="text-xs">{r.bank_name || '—'}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.account_number || ''}</div>
                  </td>
                  <td>{fmtMoney(r.opening_balance)}</td>
                  <td className="font-medium text-[var(--primary)]">{fmtMoney(r.current_balance)}</td>
                  <td><span className="panel-badge">{r.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="whitespace-nowrap">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Edit</button>
                      <button type="button" onClick={() => toggleActive(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">
                        {r.is_active ? 'Disable' : 'Enable'}
                      </button>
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
