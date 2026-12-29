'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminSalesReportPage() {
  const [rows, setRows] = useState([]);
  const [byBranch, setByBranch] = useState([]);
  useEffect(() => {
    fetch('/api/admin/reports/sales').then((r) => r.json()).then((j) => {
      if (j?.ok) { setRows(j.data || []); setByBranch(j.meta?.byBranch || []); }
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Sales Report</h1><Link href="/admin/reports" className="magic-btn-secondary">Back to Reports</Link></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {byBranch.map((b) => (
          <div key={b.branch_name} className="magic-card p-4">
            <p className="text-xs text-[var(--fg-subtle)]">{b.branch_name}</p>
            <p className="text-xl font-bold text-[var(--primary)]">৳{Number(b.revenue).toFixed(2)}</p>
            <p className="text-xs text-[var(--fg-muted)]">{b.orders} orders · Paid: ৳{Number(b.paid).toFixed(2)} · Due: ৳{Number(b.due).toFixed(2)}</p>
          </div>
        ))}
      </div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Branch</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.order_number}</td><td className="px-4 py-2.5 text-xs">{r.branch_name}</td><td className="px-4 py-2.5 text-xs">{r.customer_name_snapshot}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.total_amount).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
