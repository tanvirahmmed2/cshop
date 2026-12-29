'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminReportsPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/reports')
      .then((r) => r.json())
      .then((j) => { if (j?.ok) setSummary(j.data); })
      .finally(() => setLoading(false));
  }, []);

  const links = [
    { href: '/admin/reports/sales', label: 'Sales Report', desc: 'Revenue, paid & due breakdown by branch.' },
    { href: '/admin/reports/stocks', label: 'Stocks Report', desc: 'Variant quantities, low-stock alerts & inventory value.' },
    { href: '/admin/reports/payments', label: 'Payments Report', desc: 'Inflow & outflow ledger across payment methods.' },
    { href: '/admin/reports/expenses', label: 'Expenses Report', desc: 'Operational and purchase expenses.' },
    { href: '/admin/reports/salaries', label: 'Salaries Report', desc: 'Manager & staff payroll disbursements.' },
    { href: '/admin/reports/withdrawals', label: 'Withdrawals Report', desc: 'Shareholder & owner draw history.' },
  ];

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Reports Overview</h1>

      {loading ? <div className="magic-card p-10 text-center"><span className="loader loader-sm" /></div> : summary ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Total Sales</p><p className="text-2xl font-bold text-[var(--primary)]">৳{Number(summary.sales?.total || 0).toFixed(2)}</p><p className="text-xs text-[var(--fg-muted)]">{summary.sales?.count || 0} orders</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Total Purchases</p><p className="text-2xl font-bold">৳{Number(summary.purchases?.total || 0).toFixed(2)}</p><p className="text-xs text-[var(--fg-muted)]">{summary.purchases?.count || 0} purchases</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Payments In / Out</p><p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">৳{Number(summary.payments?.inflow || 0).toFixed(2)}</p><p className="text-xs text-rose-700 dark:text-rose-300">Out: ৳{Number(summary.payments?.outflow || 0).toFixed(2)}</p></div>
          <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Current Balance</p><p className="text-2xl font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">৳{Number(summary.balance?.total_balance || 0).toFixed(2)}</p><p className="text-xs text-[var(--fg-muted)]">Stock SKUs: {summary.stocks?.sku_count || 0}</p></div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="magic-card p-5 hover:border-[var(--primary)] transition-colors block">
            <h2 className="font-semibold text-[var(--fg)]">{l.label}</h2>
            <p className="text-sm text-[var(--fg-muted)] mt-1">{l.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
