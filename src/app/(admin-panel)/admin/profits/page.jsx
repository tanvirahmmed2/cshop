'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const fmtDate = (v) => (v ? String(v).slice(0, 10) : '—');
const labelize = (v) => String(v || '—').replace(/_/g, ' ');

export default function AdminProfitsPage() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ total_entries: 0, total_revenue: 0, gross_profit: 0, net_profit: 0, distributed_amount: 0, retained_amount: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [loading, setLoading] = useState(true);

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
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const totalPurchaseCost = rows.reduce((s, r) => s + Number(r.total_cost_of_goods || 0), 0);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Sale Profits</h1>
          <p className="panel-subtitle">Profit per sale (Sale Price − Purchase Price). Allocate manually to shareholders from Profit Allocations.</p>
        </div>
        <Link href="/admin/profit-allocations" className="magic-btn-primary">
          Allocate Profit Manually
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total sale price</p>
          <p className="panel-stat-value">{fmtMoney(summary.total_revenue)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Purchase cost (shown)</p>
          <p className="panel-stat-value">{fmtMoney(totalPurchaseCost)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Total profit</p>
          <p className="panel-stat-value text-[var(--primary)]">{fmtMoney(summary.gross_profit)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Allocated / Unallocated</p>
          <p className="panel-stat-value">{fmtMoney(summary.distributed_amount)}</p>
          <p className="text-[11px] text-[var(--fg-subtle)] mt-0.5">Remaining: {fmtMoney(Math.max(Number(summary.net_profit || 0) - Number(summary.distributed_amount || 0), 0))}</p>
        </div>
      </div>

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-2 flex-1">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order #, profit code, notes..." className="input-style sm:max-w-xs" />
          <select value={periodFilter} onChange={(e) => setPeriodFilter(e.target.value)} className="input-style sm:w-40">
            <option value="">All types</option>
            <option value="order">Sale Order</option>
            <option value="daily">Daily</option>
            <option value="monthly">Monthly</option>
            <option value="custom">Custom</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-48">
            <option value="">All allocation states</option>
            <option value="undistributed">Undistributed</option>
            <option value="partially_distributed">Partially Allocated</option>
            <option value="distributed">Allocated</option>
          </select>
        </div>
        <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Code / Order</th>
              <th className="text-right">Purchase Price</th>
              <th className="text-right">Sale Price</th>
              <th className="text-right">Profit (Sale − Cost)</th>
              <th className="text-right">Allocated</th>
              <th className="text-right">Remaining</th>
              <th>Status</th>
              <th>Date</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={9} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="panel-empty">No sale profit records found yet.</td></tr>
            ) : (
              rows.map((r) => {
                const cost = Number(r.total_cost_of_goods || 0);
                const sale = Number(r.total_revenue || 0);
                const profit = Number(r.gross_profit ?? (sale - cost));
                const allocated = Number(r.distributed_amount || 0);
                const remaining = Math.max(Number(r.net_profit ?? profit) - allocated, 0);
                return (
                  <tr key={r.id}>
                    <td>
                      <div className="font-medium font-mono text-xs">{r.order_number || r.profit_code}</div>
                      <div className="text-[11px] text-[var(--fg-subtle)] capitalize">
                        {r.channel || labelize(r.period_type)} · {r.profit_code}
                      </div>
                    </td>
                    <td className="text-right tabular-nums">{fmtMoney(cost)}</td>
                    <td className="text-right tabular-nums">{fmtMoney(sale)}</td>
                    <td className={`text-right tabular-nums font-medium ${profit >= 0 ? 'text-[var(--primary)]' : 'text-rose-600'}`}>{fmtMoney(profit)}</td>
                    <td className="text-right tabular-nums">{fmtMoney(allocated)}</td>
                    <td className="text-right tabular-nums">{fmtMoney(remaining)}</td>
                    <td><span className="panel-badge capitalize">{labelize(r.distribution_status)}</span></td>
                    <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{fmtDate(r.created_at || r.period_start)}</td>
                    <td className="text-right whitespace-nowrap">
                      <Link href={`/admin/profit-allocations?profit_id=${r.id}`} className="text-xs text-[var(--primary)] hover:underline">
                        {remaining > 0 ? 'Allocate' : 'View'}
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
