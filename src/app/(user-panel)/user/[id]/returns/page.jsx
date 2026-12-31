'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

function UserReturnsInner({ params }) {
  const { id } = use(params);
  const [rows, setRows] = useState([]);
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (type) p.set('type', type);
      if (status) p.set('status', status);
      const r = await fetch(`/api/user/returns?${p.toString()}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(j.data || []);
        setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 });
      }
    } finally {
      setLoading(false);
    }
  }, [page, type, status]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Returns & Exchanges</h1>
          <p className="panel-subtitle">Review your order return requests, exchange items, and refund amounts.</p>
        </div>
        <span className="panel-badge">Total: {meta.total}</span>
      </div>

      <div className="panel-card grid grid-cols-1 md:grid-cols-2 gap-3">
        <select value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} className="input-style">
          <option value="">All Types</option>
          <option value="return">Return</option>
          <option value="exchange">Exchange</option>
        </select>
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="input-style">
          <option value="">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Order #</th>
              <th>Type</th>
              <th>Status</th>
              <th>Items</th>
              <th>Amount</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No return or exchange records found.</td></tr>
            ) : rows.map((row) => (
              <tr key={row.id}>
                <td className="font-mono text-xs">{row.return_number}</td>
                <td className="font-mono text-xs">
                  {row.order_id ? (
                    <Link href={`/user/${id}/orders/${row.order_id}`} className="text-[var(--primary)] hover:underline">
                      {row.order_number || row.order_id}
                    </Link>
                  ) : (row.order_number || '—')}
                </td>
                <td><span className="panel-badge capitalize">{row.request_type}</span></td>
                <td><span className="panel-badge capitalize">{row.status}</span></td>
                <td className="text-xs space-y-1 max-w-xs">
                  {(row.items || []).map((it) => (
                    <div key={it.id}>
                      <span>{it.product_name || 'Item'}{it.variant_name ? ` (${it.variant_name})` : ''} &times;{it.quantity}</span>
                      {it.exchange_product_name ? (
                        <span className="block text-[var(--fg-muted)]">
                          &rarr; {it.exchange_product_name}{it.exchange_variant_name ? ` (${it.exchange_variant_name})` : ''} &times;{it.exchange_quantity || 1}
                        </span>
                      ) : null}
                    </div>
                  ))}
                  {row.reason ? <p className="text-[var(--fg-subtle)]">{row.reason}</p> : null}
                </td>
                <td className="text-xs">
                  {row.request_type === 'exchange' ? (
                    <div>
                      <div>Exchange: ৳{Number(row.exchange_total || 0).toFixed(2)}</div>
                      <div className="text-[var(--fg-muted)]">Diff: ৳{Number(row.price_difference || 0).toFixed(2)}</div>
                    </div>
                  ) : (
                    <div>Refund: ৳{Number(row.refund_amount || 0).toFixed(2)}</div>
                  )}
                </td>
                <td className="text-xs text-[var(--fg-muted)]">{new Date(row.created_at).toLocaleDateString()}</td>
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

export default function UserReturnsPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserReturnsInner params={params} />
    </Suspense>
  );
}
