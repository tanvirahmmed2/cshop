'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  branch_id: '',
  period_type: 'monthly',
  period_start: '',
  period_end: '',
  total_revenue: '',
  total_cost_of_goods: '',
  total_expenses: '0',
  other_income: '0',
  tax_amount: '0',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminProfitsPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [summary, setSummary] = useState({ total_entries: 0, total_revenue: 0, gross_profit: 0, net_profit: 0, distributed_amount: 0, retained_amount: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [distributingId, setDistributingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('distribution_status', statusFilter);
      if (periodFilter) qs.set('period_type', periodFilter);
      const res = await fetch(`/api/admin/profits?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load profits.');
      }
    } catch {
      toast.error('Network error while loading profits.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, periodFilter]);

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
      period_type: row.period_type || 'monthly',
      period_start: row.period_start ? String(row.period_start).slice(0, 10) : '',
      period_end: row.period_end ? String(row.period_end).slice(0, 10) : '',
      total_revenue: String(row.total_revenue ?? 0),
      total_cost_of_goods: String(row.total_cost_of_goods ?? 0),
      total_expenses: String(row.total_expenses ?? 0),
      other_income: String(row.other_income ?? 0),
      tax_amount: String(row.tax_amount ?? 0),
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
            period_start: form.period_start || null,
            period_end: form.period_end || null,
            total_revenue: Number(form.total_revenue || 0),
            total_cost_of_goods: Number(form.total_cost_of_goods || 0),
            total_expenses: Number(form.total_expenses || 0),
            other_income: Number(form.other_income || 0),
            tax_amount: Number(form.tax_amount || 0),
            notes: form.notes,
          }
        : {
            ...form,
            branch_id: form.branch_id || null,
            total_revenue: Number(form.total_revenue || 0),
            total_cost_of_goods: Number(form.total_cost_of_goods || 0),
            total_expenses: Number(form.total_expenses || 0),
            other_income: Number(form.other_income || 0),
            tax_amount: Number(form.tax_amount || 0),
          };
      const res = await fetch('/api/admin/profits', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save profit entry.');
        return;
      }
      toast.success(json.message || 'Profit entry saved.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving profit entry.');
    } finally {
      setSaving(false);
    }
  }

  async function autoDistribute(row) {
    if (!window.confirm(`Distribute net profit ${fmtMoney(row.net_profit)} across active shareholders by ownership %?`)) return;
    setDistributingId(row.id);
    try {
      const res = await fetch('/api/admin/profit-allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'auto', profit_id: row.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not distribute profit.');
        return;
      }
      toast.success(json.message || 'Allocations created.');
      load();
    } catch {
      toast.error('Network error while distributing profit.');
    } finally {
      setDistributingId(null);
    }
  }

  const rev = Number(form.total_revenue || 0);
  const cogs = Number(form.total_cost_of_goods || 0);
  const exp = Number(form.total_expenses || 0);
  const other = Number(form.other_income || 0);
  const tax = Number(form.tax_amount || 0);
  const grossPreview = rev - cogs;
  const netPreview = grossPreview - exp + other - tax;

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Profits</h1>
          <p className="panel-subtitle">Track period revenue, COGS, expenses, net profit, and distribution status.</p>
        </div>
        <button type="button" onClick={formOpen && !editingId ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen && !editingId ? 'Close' : '+ Record Profit'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total revenue</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_revenue)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Gross profit</p>
          <p className="panel-stat-value">{fmtMoney(summary.gross_profit)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Net profit</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.net_profit)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Distributed</p>
          <p className="panel-stat-value">{fmtMoney(summary.distributed_amount)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">{editingId ? 'Edit profit entry' : 'Record profit entry'}</h2>
            <div className="flex gap-4 text-xs text-[var(--fg-muted)]">
              <span>Gross: {fmtMoney(grossPreview)}</span>
              <span className="text-[var(--primary)] font-medium">Net: {fmtMoney(netPreview)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Period type</label>
              <select disabled={Boolean(editingId)} value={form.period_type} onChange={(e) => setForm({ ...form, period_type: e.target.value })} className="input-style disabled:opacity-60">
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Branch (optional)</label>
              <select disabled={Boolean(editingId)} value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style disabled:opacity-60">
                <option value="">Company-wide</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Period start</label>
              <input type="date" value={form.period_start} onChange={(e) => setForm({ ...form, period_start: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Period end</label>
              <input type="date" value={form.period_end} onChange={(e) => setForm({ ...form, period_end: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Total revenue (৳) *</label>
              <input required type="number" step="0.01" value={form.total_revenue} onChange={(e) => setForm({ ...form, total_revenue: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Cost of goods (৳) *</label>
              <input required type="number" step="0.01" value={form.total_cost_of_goods} onChange={(e) => setForm({ ...form, total_cost_of_goods: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Expenses (৳)</label>
              <input type="number" step="0.01" value={form.total_expenses} onChange={(e) => setForm({ ...form, total_expenses: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Other income (৳)</label>
              <input type="number" step="0.01" value={form.other_income} onChange={(e) => setForm({ ...form, other_income: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Tax amount (৳)</label>
              <input type="number" step="0.01" value={form.tax_amount} onChange={(e) => setForm({ ...form, tax_amount: e.target.value })} className="input-style" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional calculation notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : editingId ? 'Update profit' : 'Save profit'}
            </button>
          </div>
          {netPreview > 0 && shareholders.length > 0 ? (
            <div className="border-t border-[var(--border)] pt-3 space-y-2">
              <p className="text-xs font-medium text-[var(--fg-muted)]">Shareholder allocation preview (by active ownership %)</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {(() => {
                  const totalPct = shareholders.reduce((s, r) => s + Number(r.ownership_percentage || 0), 0);
                  const target = Number(((netPreview * Math.min(totalPct, 100)) / 100).toFixed(2));
                  let running = 0;
                  return shareholders.map((sh, i) => {
                    const pct = Number(sh.ownership_percentage || 0);
                    const isLast = i === shareholders.length - 1;
                    const amt = isLast ? Math.max(Number((target - running).toFixed(2)), 0) : Number(((netPreview * pct) / 100).toFixed(2));
                    running = Number((running + amt).toFixed(2));
                    return (
                      <div key={sh.id} className="rounded-md border border-[var(--border)] px-3 py-2 text-xs">
                        <div className="font-medium truncate">{sh.full_name}</div>
                        <div className="text-[var(--fg-subtle)]">{pct.toFixed(2)}% → <span className="text-[var(--primary)] font-medium">{fmtMoney(amt)}</span></div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          ) : null}
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search code, branch, notes..." className="input-style sm:max-w-xs" />
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All periods</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="quarterly">Quarterly</option>
            <option value="yearly">Yearly</option>
            <option value="custom">Custom</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-48">
            <option value="">All distribution states</option>
            <option value="undistributed">Undistributed</option>
            <option value="partially_distributed">Partially Distributed</option>
            <option value="distributed">Distributed</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Code / Period</th>
              <th>Revenue</th>
              <th>COGS</th>
              <th>Gross</th>
              <th>Expenses</th>
              <th>Net Profit</th>
              <th>Distributed</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="panel-empty">No profit entries found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.profit_code}</div>
                    <div className="text-xs text-[var(--fg-subtle)] capitalize">
                      {labelize(r.period_type)}{r.branch_name ? ` · ${r.branch_name}` : ''}
                      {(r.period_start || r.period_end) ? ` · ${fmtDate(r.period_start)} to ${fmtDate(r.period_end)}` : ''}
                    </div>
                  </td>
                  <td>{fmtMoney(r.total_revenue)}</td>
                  <td>{fmtMoney(r.total_cost_of_goods)}</td>
                  <td>{fmtMoney(r.gross_profit)}</td>
                  <td>{fmtMoney(r.total_expenses)}</td>
                  <td className="font-medium text-[var(--primary)]">{fmtMoney(r.net_profit)}</td>
                  <td>{fmtMoney(r.distributed_amount)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.distribution_status)}</span></td>
                  <td className="whitespace-nowrap">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => openEdit(r)} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Edit</button>
                      {Number(r.net_profit) > 0 && r.distribution_status !== 'distributed' ? (
                        <button type="button" disabled={distributingId === r.id} onClick={() => autoDistribute(r)} className="text-xs text-[var(--secondary)] hover:underline cursor-pointer disabled:opacity-50">
                          {distributingId === r.id ? 'Allocating...' : 'Distribute'}
                        </button>
                      ) : (
                        <Link href={`/admin/profit-allocations?profit_id=${r.id}`} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline">
                          View
                        </Link>
                      )}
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
