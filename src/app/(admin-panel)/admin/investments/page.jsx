'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  share_id: '',
  branch_id: '',
  account_target: 'central',
  balance_id: '',
  branch_balance_id: '',
  investment_type: 'equity',
  title: '',
  amount: '',
  payment_method: 'bank_transfer',
  expected_return_rate: '',
  investment_date: '',
  maturity_date: '',
  status: 'received',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminInvestmentsPage() {
  const [rows, setRows] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [shares, setShares] = useState([]);
  const [branches, setBranches] = useState([]);
  const [balances, setBalances] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [summary, setSummary] = useState({ total_count: 0, received_total: 0, pending_total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      if (typeFilter) qs.set('investment_type', typeFilter);
      const res = await fetch(`/api/admin/investments?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        setShares(Array.isArray(json.meta?.shares) ? json.meta.shares : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        setBranchBalances(Array.isArray(json.meta?.branch_balances) ? json.meta.branch_balances : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load investments.');
      }
    } catch {
      toast.error('Network error while loading investments.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, typeFilter]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  function openCreate() {
    setForm(EMPTY_FORM);
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/investments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          shareholder_id: form.shareholder_id || null,
          share_id: form.share_id || null,
          branch_id: form.branch_id || null,
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          amount: Number(form.amount),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not record investment.');
        return;
      }
      toast.success(json.message || 'Investment recorded.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while saving investment.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      const res = await fetch('/api/admin/investments', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update investment.');
        return;
      }
      toast.success(json.message || `Investment marked as ${status}.`);
      load();
    } catch {
      toast.error('Network error while updating investment.');
    }
  }

  const filteredShares = form.shareholder_id
    ? shares.filter((s) => s.shareholder_id === form.shareholder_id)
    : shares;

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Investments</h1>
          <p className="panel-subtitle">Track capital injections, equity funding, and balance inflows.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Record Investment'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total records</p>
          <p className="panel-stat-value">{Number(summary.total_count || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Received capital</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.received_total)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Pending / approved</p>
          <p className="panel-stat-value">{fmtMoney(summary.pending_total)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">New investment</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="panel-label">Title *</label>
              <input required type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Q1 Capital Injection" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Type</label>
              <select value={form.investment_type} onChange={(e) => setForm({ ...form, investment_type: e.target.value })} className="input-style">
                <option value="equity">Equity</option>
                <option value="capital_injection">Capital Injection</option>
                <option value="loan">Loan</option>
                <option value="branch_funding">Branch Funding</option>
                <option value="reinvestment">Reinvestment</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Shareholder</label>
              <select value={form.shareholder_id} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value, share_id: '' })} className="input-style">
                <option value="">Optional</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Linked share (optional)</label>
              <select value={form.share_id} onChange={(e) => setForm({ ...form, share_id: e.target.value })} className="input-style">
                <option value="">None</option>
                {filteredShares.map((s) => (
                  <option key={s.id} value={s.id}>{s.share_code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Deposit into</label>
              <select value={form.account_target} onChange={(e) => setForm({ ...form, account_target: e.target.value, balance_id: '', branch_balance_id: '' })} className="input-style">
                <option value="central">Central account</option>
                <option value="branch">Branch balance</option>
              </select>
            </div>
            {form.account_target === 'central' ? (
              <div>
                <label className="panel-label">Central account</label>
                <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                  <option value="">Default active account</option>
                  {balances.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="panel-label">Branch balance *</label>
                <select required value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
                  <option value="">Select branch balance</option>
                  {branchBalances.map((bb) => (
                    <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="panel-label">Branch (optional)</label>
              <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style">
                <option value="">Company-wide</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Payment method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Expected return %</label>
              <input type="number" step="0.01" min="0" value={form.expected_return_rate} onChange={(e) => setForm({ ...form, expected_return_rate: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Initial status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="input-style">
                <option value="received">Received (credit balance now)</option>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Investment date</label>
              <input type="date" value={form.investment_date} onChange={(e) => setForm({ ...form, investment_date: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Maturity date</label>
              <input type="date" value={form.maturity_date} onChange={(e) => setForm({ ...form, maturity_date: e.target.value })} className="input-style" />
            </div>
            <div className="sm:col-span-2">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional reference or notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Save investment'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref #, title, shareholder..." className="input-style sm:max-w-xs" />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-style sm:w-44">
            <option value="">All types</option>
            <option value="equity">Equity</option>
            <option value="capital_injection">Capital Injection</option>
            <option value="loan">Loan</option>
            <option value="branch_funding">Branch Funding</option>
            <option value="reinvestment">Reinvestment</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="received">Received</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Investment</th>
              <th>Shareholder</th>
              <th>Type</th>
              <th>Account</th>
              <th>Amount</th>
              <th>Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No investments found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.title}</div>
                    <div className="text-xs text-[var(--fg-subtle)]">{r.investment_number}</div>
                  </td>
                  <td>{r.shareholder_name || '—'}</td>
                  <td className="capitalize">{labelize(r.investment_type)}</td>
                  <td className="text-xs">{r.branch_balance_name ? `${r.branch_balance_name} (Branch)` : (r.balance_name || 'Default')}</td>
                  <td className="font-medium">{fmtMoney(r.amount)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.investment_date)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                  <td className="whitespace-nowrap">
                    {r.status === 'pending' || r.status === 'approved' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => updateStatus(r.id, 'received')} className="text-xs text-[var(--secondary)] hover:underline cursor-pointer">Mark Received</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'cancelled')} className="text-xs text-rose-600 hover:underline cursor-pointer">Cancel</button>
                      </div>
                    ) : r.status === 'received' ? (
                      <button type="button" onClick={() => updateStatus(r.id, 'refunded')} className="text-xs text-rose-600 hover:underline cursor-pointer">Refund</button>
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
