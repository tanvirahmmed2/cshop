'use client';

import { useCallback, useEffect, useState } from 'react';

export default function StaffPaymentsPage() {
  const [rows, setRows] = useState([]);
  const [meta, setMeta] = useState({ total_inflow: 0, total_outflow: 0, page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const r = await fetch(`/api/staff/payments?page=${page}&limit=25`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setRows(j.data || []); setMeta(j.meta || {}); }
    else setError(j.error || 'Access denied.');
  }, [page]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-semibold">Branch Payments</h1>
        <div className="flex gap-2"><span className="magic-pill magic-pill-secondary">In: ৳{Number(meta.total_inflow || 0).toFixed(2)}</span><span className="magic-pill magic-pill-primary">Out: ৳{Number(meta.total_outflow || 0).toFixed(2)}</span></div>
      </div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Payment #</th><th className="px-4 py-3">Direction</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Date</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((p) => (<tr key={p.id}><td className="px-4 py-2.5 font-mono text-xs">{p.payment_number}</td><td className="px-4 py-2.5 capitalize">{p.direction}</td><td className="px-4 py-2.5 capitalize text-xs">{p.payment_method}</td><td className="px-4 py-2.5 font-medium">৳{Number(p.amount).toFixed(2)}</td><td className="px-4 py-2.5 text-xs">{new Date(p.paid_at).toLocaleString()}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
