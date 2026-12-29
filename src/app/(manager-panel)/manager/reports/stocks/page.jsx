'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function ManagerStocksReportPage() {
  const [rows, setRows] = useState([]);
  useEffect(() => { fetch('/api/manager/reports/stocks').then((r) => r.json()).then((j) => { if (j?.ok) setRows(j.data || []); }); }, []);
  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Branch Stocks Report</h1><Link href="/manager/reports" className="magic-btn-secondary">Back</Link></div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Available</th><th className="px-4 py-3">Value</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((r) => (<tr key={r.id}><td className="px-4 py-2.5">{r.product_name} — {r.variant_name}</td><td className="px-4 py-2.5 font-mono text-xs">{r.sku}</td><td className="px-4 py-2.5 font-medium">{r.available_quantity}</td><td className="px-4 py-2.5">৳{Number(r.stock_value || 0).toFixed(2)}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
