'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? new Date(v).toLocaleString() : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminWalletsPage() {
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [shareholders, setShareholders] = useState([]);
  const [summary, setSummary] = useState({
    wallet_count: 0,
    total_invested: 0,
    total_profit_earned: 0,
    total_withdrawn: 0,
    total_available_profit: 0,
    total_wallet_balance: 0,
  });
  const [search, setSearch] = useState('');
  const [holderFilter, setHolderFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (holderFilter) qs.set('shareholder_id', holderFilter);
      if (sourceFilter) qs.set('source_type', sourceFilter);
      const res = await fetch(`/api/admin/wallets?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setWallets(Array.isArray(json.data) ? json.data : []);
        setTransactions(Array.isArray(json.meta?.transactions) ? json.meta.transactions : []);
        setShareholders(Array.isArray(json.meta?.shareholders) ? json.meta.shareholders : []);
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load shareholder wallets.');
      }
    } catch {
      toast.error('Network error while loading wallets.');
    } finally {
      setLoading(false);
    }
  }, [search, holderFilter, sourceFilter]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Shareholder Wallets</h1>
          <p className="panel-subtitle">Capital contributions, order profits by share %, and withdrawals per shareholder.</p>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total invested</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_invested)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Total profit earned</p>
          <p className="panel-stat-value text-[var(--secondary)]">{fmtMoney(summary.total_profit_earned)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Total withdrawn</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_withdrawn)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Combined wallet balance</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.total_wallet_balance)}</p>
        </div>
      </div>

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shareholder..." className="input-style sm:max-w-xs" />
        <select value={holderFilter} onChange={(e) => setHolderFilter(e.target.value)} className="input-style sm:w-52">
          <option value="">All shareholders</option>
          {shareholders.map((s) => (
            <option key={s.id} value={s.id}>{s.full_name} ({s.shareholder_code})</option>
          ))}
        </select>
        <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="input-style sm:w-48">
          <option value="">All transaction types</option>
          <option value="investment">Investment</option>
          <option value="investment_reversal">Investment Reversal</option>
          <option value="order_profit">Order Profit</option>
          <option value="profit_allocation">Profit Allocation</option>
          <option value="withdrawal">Withdrawal</option>
          <option value="adjustment">Adjustment</option>
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Shareholder</th>
              <th>Share %</th>
              <th>Invested (Avail)</th>
              <th>Profit Earned (Avail)</th>
              <th>Withdrawn</th>
              <th>Wallet Balance</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : wallets.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No shareholder wallets found.</td></tr>
            ) : (
              wallets.map((w) => (
                <tr key={w.id}>
                  <td>
                    <button
                      type="button"
                      onClick={() => setHolderFilter(holderFilter === w.shareholder_id ? '' : w.shareholder_id)}
                      className="text-left hover:underline cursor-pointer"
                    >
                      <div className="font-medium">{w.shareholder_name}</div>
                      <div className="text-xs text-[var(--fg-subtle)]">{w.shareholder_code}</div>
                    </button>
                  </td>
                  <td>{Number(w.ownership_percentage || 0).toFixed(2)}%</td>
                  <td>
                    <div>{fmtMoney(w.total_invested)}</div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">Avail: {fmtMoney(w.available_investment ?? w.total_invested)}</div>
                  </td>
                  <td className="text-[var(--secondary)]">
                    <div>{fmtMoney(w.total_profit_earned)}</div>
                    <div className="text-[11px] text-[var(--fg-subtle)]">Avail: {fmtMoney(w.available_profit)}</div>
                  </td>
                  <td>{fmtMoney(w.total_withdrawn)}</td>
                  <td className="font-medium text-[var(--primary)]">{fmtMoney(w.current_balance)}</td>
                  <td><span className="panel-badge capitalize">{w.status}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 pt-2">
        <h2 className="panel-section-title">Wallet Transactions Ledger</h2>
        <div className="panel-table-wrap">
          <table className="panel-table">
            <thead>
              <tr>
                <th>Txn #</th>
                <th>Shareholder</th>
                <th>Source</th>
                <th>Direction</th>
                <th>Amount</th>
                <th>Before → After</th>
                <th>Description</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
              ) : transactions.length === 0 ? (
                <tr><td colSpan={8} className="panel-empty">No wallet transactions yet.</td></tr>
              ) : (
                transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="text-xs font-medium">{t.transaction_number}</td>
                    <td>{t.shareholder_name || '—'}</td>
                    <td className="capitalize text-xs">{labelize(t.source_type)}</td>
                    <td><span className="panel-badge capitalize">{t.direction}</span></td>
                    <td className={`font-medium ${t.direction === 'credit' ? 'text-[var(--secondary)]' : 'text-rose-600'}`}>
                      {t.direction === 'credit' ? '+' : '-'}{fmtMoney(t.amount)}
                    </td>
                    <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{fmtMoney(t.balance_before)} → {fmtMoney(t.balance_after)}</td>
                    <td className="text-xs text-[var(--fg-muted)] max-w-52 truncate">{t.description || '—'}</td>
                    <td className="text-xs whitespace-nowrap">{fmtDate(t.transacted_at)}</td>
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
