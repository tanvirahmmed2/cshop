'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ItemCard from '@/components/home/cards/Item';

function SearchInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialQ = sp.get('q') || '';
  const initialPage = Math.max(1, Number(sp.get('page') || 1));

  const [q, setQ] = useState(initialQ);
  const [page, setPage] = useState(initialPage);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQ(initialQ);
    setPage(initialPage);
  }, [initialQ, initialPage]);

  useEffect(() => {
    const trimmed = q.trim();
    if (!trimmed) {
      setItems([]);
      setMeta({ page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
      return;
    }
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/home/search?q=${encodeURIComponent(trimmed)}&page=${page}&limit=12`)
        .then((r) => r.json())
        .then((j) => {
          if (j?.ok) {
            setItems(j.data || []);
            setMeta(j.meta || { page, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
          }
        })
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(timer);
  }, [q, page]);

  function onSubmit(e) {
    e.preventDefault();
    setPage(1);
    router.replace(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/search');
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="w-full flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value); }}
          placeholder="Search products, brands, categories, SKU..."
          className="input-style min-w-0 flex-1"
        />
        <button type="submit" className="magic-btn-primary px-6 py-2 cursor-pointer shrink-0">Search</button>
      </form>

      {loading ? (
        <div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>
      ) : items.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">
          {q.trim() ? `No results found for "${q.trim()}".` : 'Enter a search term above.'}
        </p>
      ) : (
        <>
          <p className="text-xs text-[var(--fg-muted)]">Found {meta.total} result(s) for &ldquo;{q.trim()}&rdquo;</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {items.map((i) => <ItemCard key={i.id} item={i} />)}
          </div>
          {meta.totalPages > 1 ? (
            <div className="magic-card px-4 py-3 flex items-center justify-between text-xs text-[var(--fg-muted)]">
              <span>Page {meta.page} of {meta.totalPages}</span>
              <div className="flex gap-2">
                <button type="button" disabled={!meta.hasPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
                <button type="button" disabled={!meta.hasNext} onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Search Products</h1>
      <Suspense fallback={<div className="py-10 flex justify-center"><span className="loader loader-sm" /></div>}>
        <SearchInner />
      </Suspense>
    </div>
  );
}
