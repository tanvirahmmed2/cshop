'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

export default function AdminOrdersPage() {
  const [rows, setRows] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [branches, setBranches] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [branchId, setBranchId] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) p.set('search', search.trim());
      if (status) p.set('status', status);
      if (channel) p.set('channel', channel);
      if (branchId) p.set('branch_id', branchId);
      const res = await fetch(`/api/admin/orders?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(json.data || []);
        setStatuses(json.meta?.statuses || []);
        setBranches(json.meta?.branches || []);
        setMeta({ total: json.meta?.total || 0, totalPages: json.meta?.totalPages || 1 });
      }
    } finally { setLoading(false); }
  }, [page, search, status, channel, branchId]);

  useEffect(() => { load(); }, [load]);

  async function handlePrint(id, channel) {
    try {
      const res = await fetch(`/api/admin/orders/${id}`);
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">Orders</h1>
          <p className="text-sm text-[var(--fg-muted)]">All online and POS orders with pagination, status, channel, and branch filters.</p>
        </div>
        <span>Total: {meta.total}</span>
      </div>

      <div className="magic-card p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search order #, name, phone..." className="input-style min-w-0" />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Statuses</option>
          {statuses.map((s) => <option key={s.id} value={s.code}>{s.name}</option>)}
        </select>
        <select value={channel} onChange={(e) => { setChannel(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Channels</option>
          <option value="online">Online</option>
          <option value="pos">POS</option>
          <option value="phone">Phone</option>
          <option value="social">Social</option>
        </select>
        <select value={branchId} onChange={(e) => { setBranchId(e.target.value); setPage(1); }} className="input-style min-w-0">
          <option value="">All Branches</option>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="panel-table">
            <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
              <tr>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total / Paid</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={9} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr> : rows.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-10 text-center text-[var(--fg-muted)]">No orders found.</td></tr>
              ) : rows.map((o) => (
                <tr key={o.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-3 font-mono text-xs"><Link href={`/admin/orders/${o.id}`} className="text-[var(--primary)] hover:underline">{o.order_number}</Link></td>
                  <td className="px-4 py-3 capitalize text-xs">{o.channel}</td>
                  <td className="px-4 py-3 text-xs">{o.branch_name || '—'}</td>
                  <td className="px-4 py-3 text-xs">{o.customer_name_snapshot || '—'}<p className="text-[var(--fg-subtle)]">{o.customer_phone_snapshot || ''}</p></td>
                  <td className="px-4 py-3"><span className="capitalize">{o.status_name || o.status_code}</span></td>
                  <td className="px-4 py-3 text-xs">৳{Number(o.total_amount).toFixed(2)} / ৳{Number(o.paid_amount).toFixed(2)}</td>
                  <td className="px-4 py-3"><span className={`capitalize ${o.payment_status === 'paid' ? 'panel-badge' : ''}`}>{o.payment_status}</span></td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{new Date(o.placed_at).toLocaleDateString()}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link href={`/admin/orders/${o.id}`} className="magic-btn-secondary !py-1 !px-2.5 text-xs">View</Link>
                      <button type="button" onClick={() => handlePrint(o.id, o.channel)} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">Print</button>
                    </div>
                  </td>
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
