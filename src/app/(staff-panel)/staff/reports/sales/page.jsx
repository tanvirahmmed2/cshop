'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function StaffSalesReportPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/staff/reports/sales').then((r) => r.json()).then((j) => {
      if (j?.ok) setRows(j.data || []); else setError(j?.error || 'Permission required.');
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Sales Report</h1><Link href="/staff/reports" className="magic-btn-secondary">Back</Link></div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="magic-card overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.order_number}</td><td className="px-4 py-2.5 text-xs">{r.customer_name_snapshot}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.total_amount).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody></table></div>
    </div>
  );
}
