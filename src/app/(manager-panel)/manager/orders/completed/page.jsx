'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

export default function ManagerCompletedOrdersPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/manager/orders/completed?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(json.error || 'Could not load records.');
      }
    } catch {
      setError('Network error while loading data.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

  async function handlePrint(id, channel) {
    try {
      const res = await fetch(`/api/manager/orders/${id}`);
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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">Completed Orders</h1>
          <p className="text-sm text-[var(--fg-muted)]">View and print completed orders.</p>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-700 dark:text-rose-300">{error}</div>
      ) : null}

      <div className="magic-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] p-4">
          <input
            type="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search completed orders..."
            className="input-style sm:max-w-xs"
          />
          <button type="button" onClick={load} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            Refresh
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="panel-table">
            <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
              <tr>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Order #</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Channel</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Customer</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Payment</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Total</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap">Date</th>
                <th className="px-4 py-3 font-medium whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[var(--fg-muted)]">No records found.</td></tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={row.id || idx} className="hover:bg-[var(--surface-hover)]/60">
                    <td className="px-4 py-3 font-mono text-xs">
                      <Link href={`/manager/orders/${row.id}`} className="text-[var(--primary)] hover:underline">
                        {row.order_number ?? '—'}
                      </Link>
                    </td>
                    <td className="px-4 py-3 capitalize text-xs">{row.channel ?? '—'}</td>
                    <td className="px-4 py-3 text-xs">{row.customer_name_snapshot ?? '—'}</td>
                    <td className="px-4 py-3"><span className="capitalize text-xs">{String(row.payment_status || '—').replace(/_/g, ' ')}</span></td>
                    <td className="px-4 py-3 text-xs font-medium">৳{Number(row.total_amount || 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{row.placed_at ? new Date(row.placed_at).toLocaleDateString() : '—'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link href={`/manager/orders/${row.id}`} className="magic-btn-secondary !py-1 !px-2.5 text-xs">View</Link>
                        <button type="button" onClick={() => handlePrint(row.id, row.channel)} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">Print</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--fg-muted)]">
            <span>Page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
