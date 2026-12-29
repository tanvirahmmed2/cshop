'use client';

import { useCallback, useEffect, useState } from 'react';

export default function UserOrdersPage() {
  const [rows, setRows] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (status) p.set('status', status);
      if (search.trim()) p.set('search', search.trim());
      const r = await fetch(`/api/user/orders?${p.toString()}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(j.data || []);
        setStatuses(j.meta?.statuses || []);
        setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 });
      }
    } finally { setLoading(false); }
  }, [page, status, search]);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">My Orders</h1><p className="text-sm text-[var(--fg-muted)]">Includes online orders and in-store POS orders linked to your phone number.</p></div>
        <span className="magic-pill">Total: {meta.total}</span>
      </div>
      <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search order #..." className="input-style min-w-0" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-style min-w-0"><option value="">All Statuses</option>{statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}</select>
      </div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total / Paid</th><th className="px-4 py-3">Date</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? <tr><td colSpan={6} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--fg-muted)]">No orders found.</td></tr> : rows.map((o) => (
              <tr key={o.id}><td className="px-4 py-3 font-mono text-xs">{o.order_number}</td><td className="px-4 py-3 text-xs">{o.branch_name || '—'}</td><td className="px-4 py-3 capitalize text-xs">{o.channel}</td><td className="px-4 py-3"><span className="magic-pill capitalize">{o.status_name || o.status_code}</span></td><td className="px-4 py-3 text-xs">৳{Number(o.total_amount).toFixed(2)} / ৳{Number(o.paid_amount).toFixed(2)}</td><td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{new Date(o.placed_at).toLocaleDateString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between text-sm"><span>Page {page} of {meta.totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button><button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button></div></div>
    </div>
  );
}
