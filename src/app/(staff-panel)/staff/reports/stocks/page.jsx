'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function StaffStocksReportPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/staff/reports/stocks').then((r) => r.json()).then((j) => {
      if (j?.ok) setRows(j.data || []); else setError(j?.error || 'Permission required.');
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">Stocks Report</h1><Link href="/staff/reports" className="magic-btn-secondary">Back</Link></div>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="panel-table-wrap"><table className="panel-table"><thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Barcode</th><th className="px-4 py-3">Available</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5">{r.product_name} — {r.variant_name}</td><td className="px-4 py-2.5 font-mono text-xs">{r.barcode || '—'}</td><td className="px-4 py-2.5 font-medium">{r.available_quantity}</td></tr>))}</tbody></table></div>
    </div>
  );
}
