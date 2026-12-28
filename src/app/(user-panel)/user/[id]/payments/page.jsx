'use client';

import { useCallback, useEffect, useState } from 'react';

export default function UserPaymentsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/user/payments');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) setRows(j.data || []);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">My Payments</h1>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Payment #</th><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Date</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? <tr><td colSpan={6} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.length === 0 ? <tr><td colSpan={6} className="px-4 py-8 text-center text-[var(--fg-muted)]">No payments recorded yet.</td></tr> : rows.map((p) => (
              <tr key={p.id}><td className="px-4 py-3 font-mono text-xs">{p.payment_number}</td><td className="px-4 py-3 font-mono text-xs">{p.order_number || '—'}</td><td className="px-4 py-3 capitalize text-xs">{p.payment_method}</td><td className="px-4 py-3 font-medium">৳{Number(p.amount).toFixed(2)}</td><td className="px-4 py-3 capitalize text-xs">{p.status}</td><td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{new Date(p.paid_at).toLocaleString()}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
