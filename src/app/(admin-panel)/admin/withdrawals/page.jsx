'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  wallet_id: '',
  wallet_source: 'profit',
  balance_id: '',
  amount: '',
  payment_method: 'cash',
  reason: '',
  notes: '',
  complete_now: true,
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminWithdrawalsPage() {
  const [rows, setRows] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [balances, setBalances] = useState([]);
  const [summary, setSummary] = useState({ total_count: 0, pending_count: 0, pending_total: 0, completed_total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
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
      if (sourceFilter) qs.set('wallet_source', sourceFilter);
      const res = await fetch(`/api/admin/withdrawals?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load withdrawals.');
      }
    } catch {
      toast.error('Network error while loading withdrawals.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, sourceFilter]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  function openCreate() {
    const defaultBal = balances.find((b) => b.is_default) || balances[0];
    setForm({ ...EMPTY_FORM, balance_id: defaultBal?.id || '' });
    setFormOpen(true);
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setFormOpen(false);
  }

  function onSelectShareholder(shareholderId) {
    const sh = shareholders.find((s) => s.id === shareholderId);
    setForm((prev) => ({
      ...prev,
      shareholder_id: shareholderId,
      wallet_id: sh?.wallet_id || '',
      amount: '',
    }));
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
          amount: Number(form.amount),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not create withdrawal.');
        return;
      }
      toast.success(json.message || 'Withdrawal processed.');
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
      rejection_reason = (window.prompt('Rejection reason (optional):') ?? '').trim();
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
  const availInvestment = selectedHolder ? Math.max(Number(selectedHolder.available_investment || 0), 0) : 0;
  const availProfit = selectedHolder ? Math.max(Number(selectedHolder.available_profit || 0), 0) : 0;
  const selectedWalletLimit = form.wallet_source === 'investment' ? availInvestment : availProfit;
  const selectedBalance = balances.find((b) => b.id === form.balance_id) || balances.find((b) => b.is_default) || balances[0] || null;
  const availBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const reqAmount = Number(form.amount || 0);
  const exceedsWallet = Boolean(selectedHolder && reqAmount > 0 && reqAmount > selectedWalletLimit);
  const exceedsBalance = Boolean(reqAmount > 0 && reqAmount > availBalance);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Withdrawals (Admin Only)</h1>
          <p className="panel-subtitle">Select shareholder, wallet, source (investment or profit), and company balance account.</p>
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
            <h2 className="text-sm font-medium">New Shareholder Wallet Withdrawal</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">1. Shareholder *</label>
              <select required value={form.shareholder_id} onChange={(e) => onSelectShareholder(e.target.value)} className="input-style">
                <option value="">Select shareholder</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.shareholder_code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="panel-label">2. Wallet *</label>
              <select required value={form.wallet_id} onChange={(e) => setForm({ ...form, wallet_id: e.target.value })} className="input-style" disabled={!selectedHolder}>
                <option value="">Select wallet</option>
                {selectedHolder ? (
                  <option value={selectedHolder.wallet_id}>
                    Total {fmtMoney(selectedHolder.wallet_balance)} (Inv {fmtMoney(availInvestment)} · Profit {fmtMoney(availProfit)})
                  </option>
                ) : null}
              </select>
            </div>

            <div>
              <label className="panel-label">3. Withdraw From *</label>
              <select required value={form.wallet_source} onChange={(e) => setForm({ ...form, wallet_source: e.target.value, amount: '' })} className="input-style">
                <option value="profit">Profit ({fmtMoney(availProfit)} available)</option>
                <option value="investment">Investment ({fmtMoney(availInvestment)} available)</option>
              </select>
            </div>

            <div>
              <label className="panel-label">4. Company Balance Account *</label>
              <select required value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                <option value="">Select account</option>
                {balances.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>
                ))}
              </select>
            </div>

            <div>
              <label className="panel-label">5. Amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className="input-style" />
              {selectedHolder ? (
                <p className="text-[11px] text-[var(--fg-subtle)] mt-1">
                  Wallet {form.wallet_source} avail: {fmtMoney(selectedWalletLimit)} · Account avail: {fmtMoney(availBalance)}
                </p>
              ) : null}
              {exceedsWallet ? <p className="text-[11px] text-rose-600 mt-0.5">Exceeds wallet {form.wallet_source} balance ({fmtMoney(selectedWalletLimit)}).</p> : null}
              {exceedsBalance ? <p className="text-[11px] text-rose-600 mt-0.5">Exceeds company balance ({fmtMoney(availBalance)}).</p> : null}
            </div>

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

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="panel-label">Reason / Notes</label>
              <input type="text" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Optional withdrawal note" className="input-style" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={form.complete_now} onChange={(e) => setForm({ ...form, complete_now: e.target.checked })} />
              <span>Complete &amp; deduct immediately</span>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving || !selectedHolder || exceedsWallet || exceedsBalance} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Processing...' : form.complete_now ? 'Withdraw Now' : 'Save Request'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref #, shareholder, reason..." className="input-style sm:max-w-xs" />
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="input-style sm:w-44">
            <option value="">All sources</option>
            <option value="profit">Profit</option>
            <option value="investment">Investment</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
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
              <th>Source</th>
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
              <tr><td colSpan={8} className="panel-empty">No withdrawals found.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium font-mono text-xs">{r.withdrawal_number}</div>
                    {r.reason ? <div className="text-xs text-[var(--fg-subtle)] truncate max-w-44">{r.reason}</div> : null}
                  </td>
                  <td>{r.shareholder_name || '—'}</td>
                  <td className="capitalize">{r.wallet_source || labelize(r.withdrawal_type)}</td>
                  <td className="text-xs">{r.balance_name || '—'}</td>
                  <td className="font-medium">{fmtMoney(r.amount)}</td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(r.requested_at)}</td>
                  <td><span className="panel-badge capitalize">{labelize(r.status)}</span></td>
                  <td className="whitespace-nowrap">
                    {r.status === 'pending' ? (
                      <div className="flex gap-2">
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
