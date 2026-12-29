'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ManagerReportsPage() {
  const [summary, setSummary] = useState(null);
  useEffect(() => {
    fetch('/api/manager/reports').then((r) => r.json()).then((j) => { if (j?.ok) setSummary(j.data); });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Branch Reports</h1>
      {summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Branch Sales</p><p className="text-2xl font-bold text-[var(--primary)]">৳{Number(summary.sales?.total || 0).toFixed(2)}</p><p className="text-xs text-[var(--fg-muted)]">{summary.sales?.count || 0} orders</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Branch Purchases</p><p className="text-2xl font-bold">৳{Number(summary.purchases?.total || 0).toFixed(2)}</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Payments In / Out</p><p className="text-lg font-bold text-emerald-700">৳{Number(summary.payments?.inflow || 0).toFixed(2)}</p><p className="text-xs text-rose-700">Out: ৳{Number(summary.payments?.outflow || 0).toFixed(2)}</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Branch Stock</p><p className="text-2xl font-bold">{summary.stocks?.total_qty || 0}</p><p className="text-xs text-[var(--fg-muted)]">{summary.stocks?.sku_count || 0} SKUs</p></div>
        </div>
      ) : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/manager/reports/sales" className="magic-card p-5 hover:border-[var(--primary)]"><h2 className="font-semibold">Sales Report</h2><p className="text-sm text-[var(--fg-muted)]">Orders & revenue for your branch.</p></Link>
        <Link href="/manager/reports/stocks" className="magic-card p-5 hover:border-[var(--primary)]"><h2 className="font-semibold">Stocks Report</h2><p className="text-sm text-[var(--fg-muted)]">Available variant quantities and stock value.</p></Link>
      </div>
    </div>
  );
}
