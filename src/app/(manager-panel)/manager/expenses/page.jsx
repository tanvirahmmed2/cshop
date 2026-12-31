'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function ManagerExpensesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/manager/expenses');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
      } else {
        setRows([]);
        setError(json.error || 'Could not load records.');
      }
    } catch {
      setError('Network error while loading data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const filtered = rows.filter((r) => {
    const term = search.trim().toLowerCase();
    if (!term) return true;
    const itemNames = Array.isArray(r.items) ? r.items.map((i) => i.item_name).join(' ') : '';
    return `${r.expense_number} ${r.title} ${r.category} ${itemNames}`.toLowerCase().includes(term);
  });

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Expenses</h1>
          <p className="panel-subtitle">Manage itemized non-product expenses using allowed cash balance.</p>
        </div>
        <Link href="/manager/expenses/new" className="magic-btn-primary">+ Add Expense</Link>
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}

      <div className="panel-card !p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref #, title, item name..." className="input-style sm:max-w-xs" />
        <button type="button" onClick={load} className="magic-btn-secondary !py-1.5 !px-3 text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Title / Category</th>
              <th>Items</th>
              <th>Total / Paid</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No expenses found.</td></tr>
            ) : filtered.map((row) => (
              <tr key={row.id}>
                <td className="font-mono text-xs">{row.expense_number || '—'}</td>
                <td>
                  <div className="font-medium">{row.title || '—'}</div>
                  <div className="text-xs text-[var(--fg-subtle)] capitalize">{row.category || '—'}</div>
                </td>
                <td className="text-xs">
                  {Array.isArray(row.items) && row.items.length > 0 ? (
                    <div className="space-y-0.5">
                      {row.items.map((it) => (
                        <div key={it.id} className="flex justify-between gap-3 max-w-xs">
                          <span className="truncate">{it.item_name}</span>
                          <span className="tabular-nums text-[var(--fg-muted)]">{fmtMoney(it.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : '—'}
                </td>
                <td className="text-xs whitespace-nowrap">
                  <span className="font-medium">{fmtMoney(row.amount)}</span>
                  <span className="block text-[var(--fg-subtle)]">Paid: {fmtMoney(row.paid_amount)}</span>
                </td>
                <td><span className="panel-badge capitalize">{String(row.status || '—').replace(/_/g, ' ')}</span></td>
                <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{row.expense_date ? String(row.expense_date).slice(0, 10) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
