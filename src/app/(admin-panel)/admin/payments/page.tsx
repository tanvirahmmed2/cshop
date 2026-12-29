'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminPaymentsPage() {
  const [rows, setRows] = useState([]);
  const [direction, setDirection] = useState('');
  const [method, setMethod] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1, total_inflow: 0, total_outflow: 0 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '25' });
      if (direction) p.set('direction', direction);
      if (method) p.set('method', method);
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`/api/admin/payments?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(json.data || []);
        setMeta(json.meta || { total: 0, totalPages: 1, total_inflow: 0, total_outflow: 0 });
      }
    } finally { setLoading(false); }
  }, [page, direction, method, search]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Payments</h1>
        <div className="flex gap-2">
          <span className="magic-pill magic-pill-secondary">Inflow: ৳{Number(meta.total_inflow || 0).toFixed(2)}</span>
          <span className="magic-pill magic-pill-primary">Outflow: ৳{Number(meta.total_outflow || 0).toFixed(2)}</span>
        </div>
      </div>

      <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-3 gap-3">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search payment #, ref..." className="input-style min-w-0" />
        <select value={direction} onChange={(e) => { setDirection(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Directions</option>
          <option value="inflow">Inflow</option>
          <option value="outflow">Outflow</option>
        </select>
        <select value={method} onChange={(e) => { setMethod(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Methods</option>
          <option value="cash">Cash</option>
          <option value="card">Card</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="bkash">bKash</option>
          <option value="nagad">Nagad</option>
        </select>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Payment #</th>
                <th className="px-4 py-3">Direction</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={8} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs">{p.payment_number}</td>
                  <td className="px-4 py-3"><span className={`magic-pill capitalize ${p.direction === 'inflow' ? 'magic-pill-secondary' : 'magic-pill-primary'}`}>{p.direction}</span></td>
                  <td className="px-4 py-3 capitalize text-xs">{p.reference_type}</td>
                  <td className="px-4 py-3 capitalize text-xs">{p.payment_method}</td>
                  <td className="px-4 py-3 text-xs">{p.branch_name || 'Central'}</td>
                  <td className="px-4 py-3 font-medium">৳{Number(p.amount).toFixed(2)}</td>
                  <td className="px-4 py-3 capitalize text-xs">{p.status}</td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{new Date(p.paid_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--fg-muted)]">Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}
