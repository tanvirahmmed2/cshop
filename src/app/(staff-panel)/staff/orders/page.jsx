'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

export default function StaffOrdersPage() {
  const [rows, setRows] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const p = new URLSearchParams({ page: String(page), limit: '20' });
    if (search.trim()) p.set('search', search.trim());
    if (status) p.set('status', status);
    const r = await fetch(`/api/staff/orders?${p.toString()}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setRows(j.data || []); setStatuses(j.meta?.statuses || []); setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 }); }
    else setError(j.error || 'Could not load orders.');
  }, [page, search, status]);
  useEffect(() => { load(); }, [load]);

  async function handlePrint(id, channel) {
    try {
      const res = await fetch(`/api/staff/orders/${id}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error || 'Could not load order for printing.');
        return;
      }
      printOrderSlip(json.data, { thermal: channel === 'pos' });
    } catch {
      toast.error('Network error while loading order slip.');
    }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">Branch Orders</h1><span>Total: {meta.total}</span></div>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search order #, customer..." className="input-style min-w-0" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-style min-w-0"><option value="">All Statuses</option>{statuses.map((s) => <option key={s.id} value={s.code}>{s.name}</option>)}</select>
      </div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Date</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((o) => (<tr key={o.id}><td className="px-4 py-2.5 font-mono text-xs"><Link href={`/staff/orders/${o.id}`} className="text-[var(--primary)] hover:underline">{o.order_number}</Link></td><td className="px-4 py-2.5 text-xs">{o.customer_name_snapshot}</td><td className="px-4 py-2.5 capitalize text-xs">{o.status_name || o.status_code}</td><td className="px-4 py-2.5 font-medium">৳{Number(o.total_amount).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{o.payment_status}</td><td className="px-4 py-2.5 text-xs">{new Date(o.placed_at).toLocaleDateString()}</td><td className="px-4 py-2.5 text-right whitespace-nowrap"><div className="inline-flex items-center gap-1.5"><Link href={`/staff/orders/${o.id}`} className="magic-btn-secondary !py-1 !px-2.5 text-xs">View</Link><button type="button" onClick={() => handlePrint(o.id, o.channel)} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">Print</button></div></td></tr>))}</tbody>
        </table>
      </div>
      <div className="flex justify-between text-sm"><span>Page {page} of {meta.totalPages}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button><button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button></div></div>
    </div>
  );
}
