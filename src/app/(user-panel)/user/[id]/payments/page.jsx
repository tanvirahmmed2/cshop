'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

function UserPaymentsInner({ params }) {
  const { id: userId } = use(params);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`/api/user/payments?page=${page}&limit=20`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(j.data || []);
        setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 });
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <h1 className="panel-title">My Payments</h1>
        <span className="panel-badge">Total: {meta.total}</span>
      </div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Payment #</th>
              <th>Order #</th>
              <th>Type</th>
              <th>Method</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No payments recorded yet.</td></tr>
            ) : rows.map((p) => (
              <tr key={p.id}>
                <td className="font-mono text-xs">{p.payment_number}</td>
                <td className="font-mono text-xs">
                  {p.order_id ? (
                    <Link href={`/user/${userId}/orders/${p.order_id}`} className="text-[var(--primary)] hover:underline">
                      {p.order_number || p.order_id}
                    </Link>
                  ) : (p.order_number || '—')}
                </td>
                <td><span className="panel-badge capitalize">{p.direction === 'outflow' ? 'Refund' : 'Payment'}</span></td>
                <td className="capitalize text-xs">{String(p.payment_method || '').replace(/_/g, ' ')}</td>
                <td className={`font-medium ${p.direction === 'outflow' ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                  {p.direction === 'outflow' ? '-' : ''}৳{Number(p.amount).toFixed(2)}
                </td>
                <td><span className="panel-badge capitalize">{p.status}</span></td>
                <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{new Date(p.paid_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span>Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}

export default function UserPaymentsPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserPaymentsInner params={params} />
    </Suspense>
  );
}
