'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminItemsPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`/api/admin/items?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(json.data || []);
        setMeta({ total: json.meta?.total || 0, totalPages: json.meta?.totalPages || 1 });
      } else setError(json.error || 'Could not load products.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    const res = await fetch(`/api/admin/items?id=${id}`, { method: 'DELETE' });
    if (res.ok) load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Products & Variants</h1>
          <p className="text-sm text-[var(--fg-muted)]">Each product requires at least one variant storing purchase, wholesale, and sell prices.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/items/units" className="magic-btn-secondary">Product Units</Link>
          <Link href="/admin/items/new" className="magic-btn-primary">+ New Product</Link>
        </div>
      </div>

      <div className="magic-card p-4 flex flex-col sm:flex-row gap-3 justify-between items-center">
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search product name, SKU, barcode..." className="input-style min-w-0 flex-1" />
        <span className="magic-pill shrink-0">Total: {meta.total}</span>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Brand / Category</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Variants</th>
                <th className="px-4 py-3">Min Sell Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={8} className="px-4 py-10 text-center"><span className="loader loader-sm" /></td></tr> : rows.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-[var(--fg-muted)]">No products found.</td></tr>
              ) : rows.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--surface-hover)]/60">
                  <td className="px-4 py-2.5">{p.image_url ? <img src={p.image_url} alt={p.name} className="h-10 w-10 rounded object-cover border border-[var(--border)]" /> : <span className="text-xs text-[var(--fg-subtle)]">—</span>}</td>
                  <td className="px-4 py-3 font-medium">{p.name}<p className="text-[11px] font-mono text-[var(--fg-subtle)]">{p.slug}</p></td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{p.brand_name || '—'} · {p.category_name || '—'}</td>
                  <td className="px-4 py-3 text-xs">{p.unit_name || '—'}</td>
                  <td className="px-4 py-3"><span className="magic-pill">{p.variant_count}</span></td>
                  <td className="px-4 py-3 font-medium">৳{Number(p.min_price || 0).toFixed(2)}</td>
                  <td className="px-4 py-3">{p.total_stock}</td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <Link href={`/admin/items/${p.slug}`} className="text-xs text-[var(--primary)] hover:underline">Edit</Link>
                    <button type="button" onClick={() => remove(p.id)} className="text-xs text-rose-700 hover:underline cursor-pointer">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="text-[var(--fg-muted)]">Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>
    </div>
  );
}
