'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  profit_id: '',
  shareholder_id: '',
  ownership_percentage: '',
  allocated_amount: '',
  credit_now: true,
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

function ProfitAllocationsInner() {
  const sp = useSearchParams();
  const initialProfitId = sp.get('profit_id') || '';

  const [rows, setRows] = useState([]);
  const [profits, setProfits] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [summary, setSummary] = useState({ total_count: 0, total_allocated: 0, pending_total: 0, credited_total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [profitFilter, setProfitFilter] = useState(initialProfitId);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(Boolean(initialProfitId));
  const [form, setForm] = useState({ ...EMPTY_FORM, profit_id: initialProfitId });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (profitFilter) qs.set('profit_id', profitFilter);
      const res = await fetch(`/api/admin/profit-allocations?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setProfits(Array.isArray(json.meta?.profits) ? json.meta.profits : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load profit allocations.');
      }
    } catch {
      toast.error('Network error while loading profit allocations.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, profitFilter]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  function openCreate() {
    setForm({ ...EMPTY_FORM, profit_id: profitFilter || '' });
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  const selectedProfit = profits.find((p) => p.id === form.profit_id) || null;
  const remainingProfit = selectedProfit ? Number(selectedProfit.remaining_amount ?? Math.max(Number(selectedProfit.net_profit || 0) - Number(selectedProfit.distributed_amount || 0), 0)) : 0;
  const exceedsRemaining = Boolean(selectedProfit && Number(form.allocated_amount || 0) > remainingProfit + 0.009);

  function selectShareholder(shareholderId) {
    const sh = shareholders.find((s) => s.id === shareholderId);
    const pct = sh ? Number(sh.ownership_percentage || 0) : 0;
    const baseNet = selectedProfit ? Number(selectedProfit.net_profit || 0) : 0;
    const suggested = pct > 0 && baseNet > 0 ? Math.min(Number(((baseNet * pct) / 100).toFixed(2)), remainingProfit) : '';
    setForm({
      ...form,
      shareholder_id: shareholderId,
      ownership_percentage: sh ? String(pct) : '',
      allocated_amount: suggested !== '' ? String(suggested) : '',
    });
  }

  function selectProfit(profitId) {
    const pr = profits.find((p) => p.id === profitId);
    const sh = shareholders.find((s) => s.id === form.shareholder_id);
    const pct = sh ? Number(sh.ownership_percentage || 0) : Number(form.ownership_percentage || 0);
    const rem = pr ? Number(pr.remaining_amount ?? Math.max(Number(pr.net_profit || 0) - Number(pr.distributed_amount || 0), 0)) : 0;
    const baseNet = pr ? Number(pr.net_profit || 0) : 0;
    const suggested = pct > 0 && baseNet > 0 ? Math.min(Number(((baseNet * pct) / 100).toFixed(2)), rem) : '';
    setForm({
      ...form,
      profit_id: profitId,
      allocated_amount: suggested !== '' ? String(suggested) : '',
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (exceedsRemaining) {
      toast.error(`Amount exceeds remaining unallocated profit (${fmtMoney(remainingProfit)}).`);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/profit-allocations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profit_id: form.profit_id,
          shareholder_id: form.shareholder_id,
          ownership_percentage: Number(form.ownership_percentage || 0),
          allocated_amount: Number(form.allocated_amount || 0),
          credit_now: Boolean(form.credit_now),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save allocation.');
        return;
      }
      toast.success(json.message || 'Allocation saved.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving allocation.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      const res = await fetch('/api/admin/profit-allocations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update status.');
        return;
      }
      toast.success(json.message || `Marked as ${status}.`);
      load();
    } catch {
      toast.error('Network error while updating allocation.');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Profit Allocations</h1>
          <p className="panel-subtitle">Manually allocate undistributed sale profits to shareholders based on their share %.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Allocate Profit'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total allocations</p>
          <p className="panel-stat-value">{Number(summary.total_count || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Allocated total</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_allocated)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Pending</p>
          <p className="panel-stat-value">{fmtMoney(summary.pending_total)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Credited to wallets</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.credited_total)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium">Manual Profit Allocation</h2>
            {selectedProfit ? (
              <span className="text-xs text-[var(--fg-muted)]">
                Remaining: <strong className="text-[var(--primary)]">{fmtMoney(remainingProfit)}</strong>
              </span>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Sale profit entry *</label>
              <select required value={form.profit_id} onChange={(e) => selectProfit(e.target.value)} className="input-style">
                <option value="">Select profit record</option>
                {profits.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.order_number || p.profit_code} · Profit {fmtMoney(p.net_profit)} (Left {fmtMoney(p.remaining_amount)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Shareholder *</label>
              <select required value={form.shareholder_id} onChange={(e) => selectShareholder(e.target.value)} className="input-style">
                <option value="">Select shareholder</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name} ({Number(s.ownership_percentage || 0).toFixed(2)}%)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Share % *</label>
              <input required type="number" step="0.01" min="0" max="100" value={form.ownership_percentage} onChange={(e) => setForm({ ...form, ownership_percentage: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Allocated amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.allocated_amount} onChange={(e) => setForm({ ...form, allocated_amount: e.target.value })} className="input-style" />
              {exceedsRemaining ? <p className="text-[11px] text-rose-600 mt-1">Exceeds remaining profit ({fmtMoney(remainingProfit)}).</p> : null}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={form.credit_now} onChange={(e) => setForm({ ...form, credit_now: e.target.checked })} />
              <span>Credit shareholder wallet immediately</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving || exceedsRemaining} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : form.credit_now ? 'Allocate & Credit Wallet' : 'Save Pending Allocation'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, profit code, shareholder..." className="input-style sm:max-w-xs" />
          <select value={profitFilter} onChange={(e) => setProfitFilter(e.target.value)} className="input-style sm:w-56">
            <option value="">All profit records</option>
            {profits.map((p) => (
              <option key={p.id} value={p.id}>{p.order_number || p.profit_code} ({fmtMoney(p.net_profit)})</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="credited">Credited</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="reinvested">Reinvested</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Order / Profit</th>
              <th>Shareholder</th>
              <th>Share %</th>
              <th>Allocated</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No allocations found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium font-mono text-xs">{r.order_number || r.profit_code || '—'}</div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">Profit {fmtMoney(r.net_profit)}</div>
                  </td>
                  <td>
                    <div>{r.shareholder_name || '—'}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.shareholder_code || ''}</div>
                  </td>
                  <td>{Number(r.ownership_percentage || 0).toFixed(2)}%</td>
                  <td className="font-medium text-[var(--primary)]">{fmtMoney(r.allocated_amount)}</td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(r.allocated_at)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                  <td className="whitespace-nowrap">
                    {r.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => updateStatus(r.id, 'credited')} className="text-xs text-[var(--secondary)] hover:underline cursor-pointer">Credit</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'reinvested')} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Reinvest</button>
                      </div>
                    ) : (
                      <span className="text-xs text-[var(--fg-subtle)]">—</span>
                    )}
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

export default function AdminProfitAllocationsPage() {
  return (
    <Suspense fallback={<div className="panel-empty"><span className="loader loader-sm" /></div>}>
      <ProfitAllocationsInner />
    </Suspense>
  );
}
