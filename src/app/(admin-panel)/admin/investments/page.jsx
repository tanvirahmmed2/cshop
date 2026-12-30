'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  shareholder_id: '',
  share_id: '',
  balance_id: '',
  amount: '',
  payment_method: 'cash',
  investment_date: '',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminInvestmentsPage() {
  const [rows, setRows] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [shares, setShares] = useState([]);
  const [balances, setBalances] = useState([]);
  const [summary, setSummary] = useState({ total_count: 0, total_capital: 0, this_month_capital: 0 });
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/admin/investments?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTransactions(Array.isArray(json.meta?.transactions) ? json.meta.transactions : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        setShares(Array.isArray(json.meta?.shares) ? json.meta.shares : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load investments.');
      }
    } catch {
      toast.error('Network error while loading investments.');
    } finally {
      setLoading(false);
    }
  }, [search]);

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
          shareholder_id: form.shareholder_id,
          share_id: form.share_id || null,
          balance_id: form.balance_id || null,
          amount: Number(form.amount),
          payment_method: form.payment_method,
          investment_date: form.investment_date || undefined,
          notes: form.notes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not add capital.');
        return;
      }
      toast.success(json.message || 'Capital added and balance updated.');
      closeForm();
      load();
    } catch {
      toast.error('Network error while adding capital.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReverse(row) {
    if (!window.confirm(`Reverse capital contribution ${row.investment_number} (${fmtMoney(row.amount)}) and deduct from the balance account?`)) return;
    try {
      const res = await fetch(`/api/admin/investments?id=${encodeURIComponent(row.id)}`, { method: 'DELETE' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not reverse capital entry.');
        return;
      }
      toast.success(json.message || 'Capital entry reversed.');
      load();
    } catch {
      toast.error('Network error while reversing capital.');
    }
  }

  const filteredShares = form.shareholder_id
    ? shares.filter((s) => s.shareholder_id === form.shareholder_id)
    : [];

  const selectedBalance = form.balance_id
    ? balances.find((b) => b.id === form.balance_id)
    : balances.find((b) => b.is_default) || balances[0];
  const currentBal = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const addAmount = Number(form.amount || 0);
  const projectedBal = addAmount > 0 ? currentBal + addAmount : currentBal;

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Investments</h1>
          <p className="panel-subtitle">Capital added to central business accounts by shareholders.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : openCreate} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Add Capital'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total capital added</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_capital)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Added this month</p>
          <p className="panel-stat-value">{fmtMoney(summary.this_month_capital)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Total contributions</p>
          <p className="panel-stat-value">{Number(summary.total_count || 0)}</p>
        </div>
      </div>

      {formOpen ? (
        <form onSubmit={handleSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">Add shareholder capital</h2>
            <span className="text-xs text-[var(--fg-muted)]">
              Account balance: {fmtMoney(currentBal)} → <span className="text-[var(--secondary)] font-medium">{fmtMoney(projectedBal)}</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="panel-label">Shareholder *</label>
              <select required value={form.shareholder_id} onChange={(e) => setForm({ ...form, shareholder_id: e.target.value, share_id: '' })} className="input-style">
                <option value="">Select shareholder</option>
                {shareholders.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({Number(s.ownership_percentage || 0).toFixed(2)}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Central account *</label>
              <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                <option value="">Default active account</option>
                {balances.map((b) => (
                  <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="panel-label">Amount (৳) *</label>
              <input required type="number" step="0.01" min="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0.00" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Payment method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="cheque">Cheque</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Date</label>
              <input type="date" value={form.investment_date} onChange={(e) => setForm({ ...form, investment_date: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Linked share (optional)</label>
              <select value={form.share_id} onChange={(e) => setForm({ ...form, share_id: e.target.value })} className="input-style">
                <option value="">None</option>
                {filteredShares.map((s) => (
                  <option key={s.id} value={s.id}>{s.share_code} ({Number(s.percentage || 0).toFixed(2)}%)</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="panel-label">Notes</label>
              <input type="text" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Optional notes" className="input-style" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
              {saving ? 'Adding...' : 'Add capital'}
            </button>
          </div>
        </form>
      ) : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref #, shareholder, notes..." className="input-style sm:max-w-xs" />
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Shareholder</th>
              <th>Account</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Date</th>
              <th>Notes</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No capital contributions yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="font-medium text-xs">{r.investment_number}</div>
                    {r.share_code ? <div className="text-[11px] text-[var(--fg-subtle)]">{r.share_code}</div> : null}
                  </td>
                  <td>
                    <div>{r.shareholder_name || '—'}</div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">{r.shareholder_code || ''}</div>
                  </td>
                  <td className="text-xs">{r.balance_name || 'Central'}</td>
                  <td className="capitalize text-xs">{labelize(r.payment_method)}</td>
                  <td className="font-medium text-[var(--secondary)]">+{fmtMoney(r.amount)}</td>
                  <td className="whitespace-nowrap text-xs">{fmtDate(r.investment_date)}</td>
                  <td className="text-xs text-[var(--fg-muted)] max-w-44 truncate">{r.notes || '—'}</td>
                  <td>
                    <button type="button" onClick={() => handleReverse(r)} className="text-xs text-rose-600 hover:underline cursor-pointer">Reverse</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 pt-2">
        <h2 className="panel-section-title">Capital Ledger</h2>
        <div className="panel-table-wrap">
          <table className="panel-table">
            <thead>
              <tr>
                <th>Txn #</th>
                <th>Investment #</th>
                <th>Shareholder</th>
                <th>Account</th>
                <th>Added</th>
                <th>Before → After</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={7} className="panel-empty">No capital transactions yet.</td></tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="text-xs font-medium">{t.transaction_number}</td>
                    <td className="text-xs text-[var(--fg-muted)]">{t.investment_number || '—'}</td>
                    <td>{t.shareholder_name || '—'}</td>
                    <td className="text-xs">{t.balance_name || '—'}</td>
                    <td className="font-medium text-[var(--secondary)]">+{fmtMoney(t.amount)}</td>
                    <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{fmtMoney(t.balance_before)} → {fmtMoney(t.balance_after)}</td>
                    <td className="whitespace-nowrap text-xs">{fmtDate(t.transacted_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
