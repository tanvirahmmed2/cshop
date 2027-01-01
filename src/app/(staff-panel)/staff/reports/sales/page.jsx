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
      <div className="flex justify-between items-center"><h1 className="panel-title">Sales Report</h1><Link href="/staff/reports" className="magic-btn-secondary">Back</Link></div>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="panel-table-wrap"><table className="panel-table"><thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th></tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.order_number}</td><td className="px-4 py-2.5 text-xs">{r.customer_name_snapshot}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.total_amount).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody></table></div>
    </div>
  );
}
