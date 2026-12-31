'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminSalesReportPage() {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ revenue: 0, paid: 0, due: 0, orders: 0 });
  useEffect(() => {
    fetch('/api/admin/reports/sales').then((r) => r.json()).then((j) => {
      if (j?.ok) {
        const list = j.data || [];
        setRows(list);
        if (j.meta?.summary) {
          setSummary(j.meta.summary);
        } else {
          setSummary({
            orders: list.length,
            revenue: list.reduce((s, r) => s + Number(r.total_amount || 0), 0),
            paid: list.reduce((s, r) => s + Number(r.paid_amount || 0), 0),
            due: list.reduce((s, r) => s + Number(r.due_amount || 0), 0),
          });
        }
      }
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="panel-title">Sales Report</h1><Link href="/admin/reports" className="magic-btn-secondary">Back to Reports</Link></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="panel-card">
          <p className="text-xs text-[var(--fg-subtle)]">Total Revenue</p>
          <p className="text-xl font-medium text-[var(--primary)]">৳{Number(summary.revenue || 0).toFixed(2)}</p>
          <p className="text-xs text-[var(--fg-muted)]">{Number(summary.orders || 0)} orders</p>
        </div>
        <div className="panel-card">
          <p className="text-xs text-[var(--fg-subtle)]">Total Paid</p>
          <p className="text-xl font-medium">৳{Number(summary.paid || 0).toFixed(2)}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs text-[var(--fg-subtle)]">Total Due</p>
          <p className="text-xl font-medium">৳{Number(summary.due || 0).toFixed(2)}</p>
        </div>
      </div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Order #</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Status</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5 font-mono text-xs">{r.order_number}</td><td className="px-4 py-2.5 text-xs">{r.customer_name_snapshot}</td><td className="px-4 py-2.5 font-medium">৳{Number(r.total_amount).toFixed(2)}</td><td className="px-4 py-2.5 capitalize text-xs">{r.payment_status}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
