'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function StaffItemsPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    const r = await fetch(`/api/staff/items${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setRows(j.data || []);
    else setError(j.error || 'Could not load items.');
  }, [search]);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <h1 className="text-2xl font-semibold">Branch Catalog & Stock</h1>
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products..." className="input-style min-w-0 sm:w-64" />
      </div>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Product</th><th className="px-4 py-3">Brand / Category</th><th className="px-4 py-3">Unit</th><th className="px-4 py-3">Min Price</th><th className="px-4 py-3">Branch Stock</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((p) => (<tr key={p.id}><td className="px-4 py-2.5 font-medium"><Link href={`/staff/items/${p.slug}`} className="text-[var(--primary)] hover:underline">{p.name}</Link></td><td className="px-4 py-2.5 text-xs">{p.brand_name || '—'} · {p.category_name || '—'}</td><td className="px-4 py-2.5 text-xs">{p.unit_name || '—'}</td><td className="px-4 py-2.5">৳{Number(p.min_price || 0).toFixed(2)}</td><td className="px-4 py-2.5 font-semibold">{p.branch_stock}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
