'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function StaffReportsPage() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch('/api/staff/reports').then((r) => r.json()).then((j) => {
      if (j?.ok) setSummary(j.data);
      else setError(j?.error || 'Permission required.');
    });
  }, []);
  return (
    <div className="space-y-5 w-full">
      <h1 className="panel-title">Branch Reports</h1>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      {summary ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="panel-card"><p className="text-xs text-[var(--fg-subtle)]">Branch Sales</p><p className="panel-title text-[var(--primary)]">৳{Number(summary.sales?.total || 0).toFixed(2)}</p></div>
          <div className="panel-card"><p className="text-xs text-[var(--fg-subtle)]">Branch Stock Qty</p><p className="panel-title">{summary.stocks?.total_qty || 0}</p></div>
          <div className="panel-card"><p className="text-xs text-[var(--fg-subtle)]">Payments In</p><p className="panel-title text-emerald-700">৳{Number(summary.payments?.inflow || 0).toFixed(2)}</p></div>
        </div>
      ) : null}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/staff/reports/sales" className="panel-card"><h2 className="font-medium">Sales Report</h2></Link>
        <Link href="/staff/reports/stocks" className="panel-card"><h2 className="font-medium">Stocks Report</h2></Link>
      </div>
    </div>
  );
}
