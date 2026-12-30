'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  branch_id: '',
  account_target: 'central',
  balance_id: '',
  branch_balance_id: '',
  withdrawal_type: 'profit_share',
  amount: '',
  payment_method: 'bank_transfer',
  reason: '',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminWithdrawalsPage() {
  const [rows, setRows] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [branches, setBranches] = useState([]);
  const [balances, setBalances] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [summary, setSummary] = useState({ total_count: 0, pending_count: 0, pending_total: 0, completed_total: 0 });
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
      if (typeFilter) qs.set('withdrawal_type', typeFilter);
      const res = await fetch(`/api/admin/withdrawals?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        setBranchBalances(Array.isArray(json.meta?.branch_balances) ? json.meta.branch_balances : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load withdrawals.');
      }
    } catch {
      toast.error('Network error while loading withdrawals.');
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
      const res = await fetch('/api/admin/withdrawals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          shareholder_id: form.shareholder_id || null,
          branch_id: form.branch_id || null,
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          amount: Number(form.amount),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not create withdrawal.');
        return;
      }
      toast.success(json.message || 'Withdrawal request created.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while creating withdrawal.');
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id, status) {
    let rejection_reason = '';
    if (status === 'rejected') {
      const r = window.prompt('Rejection reason (optional):') ?? '';
      rejection_reason = r.trim();
    }
    try {
      const res = await fetch('/api/admin/withdrawals', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, ...(rejection_reason ? { rejection_reason } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update withdrawal.');
        return;
      }
      toast.success(json.message || `Withdrawal marked as ${status}.`);
      load();
    } catch {
      toast.error('Network error while updating withdrawal.');
    }
  }

  const selectedHolder = shareholders.find((s) => s.id === form.shareholder_id) || null;
  const availableProfit = selectedHolder ? Number(selectedHolder.available_profit ?? Math.max(Number(selectedHolder.total_profit_earned || 0) - Number(selectedHolder.total_withdrawn || 0), 0)) : null;
  const requiresProfitCheck = Boolean(selectedHolder && ['profit_share', 'dividend'].includes(form.withdrawal_type));
  const selectedBalance = form.account_target === 'branch'
    ? branchBalances.find((bb) => bb.id === form.branch_balance_id)
    : (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const reqAmount = Number(form.amount || 0);
  const exceedsBalance = reqAmount > 0 && reqAmount > availableBalance;
  const exceedsProfit = requiresProfitCheck && reqAmount > 0 && reqAmount > (availableProfit ?? 0);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Withdrawals</h1>
          <p className="panel-subtitle">Manage payout requests and deduct settled amounts from the chosen account.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ New Withdrawal'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total requests</p>
          <p className="panel-stat-value">{Number(summary.total_count || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Pending requests</p>
          <p className="panel-stat-value">{Number(summary.pending_count || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Pending amount</p>
          <p className="panel-stat-value">{fmtMoney(summary.pending_total)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Completed payouts</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.completed_total)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">New withdrawal request</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Shareholder (optional)</label>
              <select value={form.shareholder_id} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value })} className="input-style">
                <option value="">None / General</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>{s.full_name} (Profit avail: {fmtMoney(s.available_profit ?? 0)})</option>
                ))}
              </select>
              {selectedHolder ? (
                <p className="text-[11px] text-[var(--fg-subtle)] mt-1">Available profit: {fmtMoney(availableProfit)}</p>
              ) : null}
            </div>
            <div>
              <label className="panel-label">Withdrawal type</label>
              <select value={form.withdrawal_type} onChange={(e) => setForm({ ...form, withdrawal_type: e.target.value })} className="input-style">
                <option value="profit_share">Profit Share</option>
                <option value="dividend">Dividend</option>
                <option value="owner_draw">Owner Draw</option>
                <option value="capital_return">Capital Return</option>
                <option value="branch_cash_out">Branch Cash Out</option>
                <option value="refund">Refund</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className="input-style" />
              <p className="text-[11px] text-[var(--fg-subtle)] mt-1">Account available: {fmtMoney(availableBalance)}</p>
              {exceedsBalance ? <p className="text-[11px] text-rose-600 mt-0.5">Exceeds account balance ({fmtMoney(availableBalance)}).</p> : null}
              {exceedsProfit ? <p className="text-[11px] text-rose-600 mt-0.5">Exceeds shareholder profit ({fmtMoney(availableProfit)}).</p> : null}
            </div>
            <div>
              <label className="panel-label">Deduct from</label>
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
                <label className="panel-label">Branch balance</label>
                <select required value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
                  <option value="">Select branch balance</option>
                  {branchBalances.map((bb) => (
                    <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="panel-label">Payment method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Branch (optional)</label>
              <select value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style">
                <option value="">Company-wide</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="panel-label">Reason</label>
              <input type="text" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Purpose of withdrawal" className="input-style" />
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving || exceedsBalance || exceedsProfit} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Saving...' : 'Submit request'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref #, shareholder, reason..." className="input-style sm:max-w-xs" />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="input-style sm:w-44">
            <option value="">All types</option>
            <option value="profit_share">Profit Share</option>
            <option value="dividend">Dividend</option>
            <option value="owner_draw">Owner Draw</option>
            <option value="capital_return">Capital Return</option>
            <option value="branch_cash_out">Branch Cash Out</option>
            <option value="refund">Refund</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Shareholder</th>
              <th>Type</th>
              <th>Account</th>
              <th>Amount</th>
              <th>Requested</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No withdrawals found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium">{r.withdrawal_number}</div>
                    {r.reason ? <div className="text-xs text-[var(--fg-subtle)] truncate max-w-44">{r.reason}</div> : null}
                  </td>
                  <td>{r.shareholder_name || '—'}</td>
                  <td className="capitalize">{labelize(r.withdrawal_type)}</td>
                  <td className="text-xs">{r.branch_balance_name ? `${r.branch_balance_name} (Branch)` : (r.balance_name || 'Default')}</td>
                  <td className="font-medium">{fmtMoney(r.amount)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.requested_at)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                  <td className="whitespace-nowrap">
                    {r.status === 'pending' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => updateStatus(r.id, 'approved')} className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] underline cursor-pointer">Approve</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'completed')} className="text-xs text-[var(--secondary)] hover:underline cursor-pointer">Complete</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'rejected')} className="text-xs text-rose-600 hover:underline cursor-pointer">Reject</button>
                      </div>
                    ) : r.status === 'approved' || r.status === 'processing' ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => updateStatus(r.id, 'completed')} className="text-xs text-[var(--secondary)] hover:underline cursor-pointer">Complete</button>
                        <button type="button" onClick={() => updateStatus(r.id, 'cancelled')} className="text-xs text-rose-600 hover:underline cursor-pointer">Cancel</button>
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
