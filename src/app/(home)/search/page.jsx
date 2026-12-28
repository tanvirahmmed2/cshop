'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ItemCard from '@/components/home/cards/Item';

function SearchInner() {
  const sp = useSearchParams();
  const initialQ = sp.get('q') || '';
  const [q, setQ] = useState(initialQ);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setQ(initialQ);
  }, [initialQ]);

  useEffect(() => {
    if (!q.trim()) { setItems([]); return; }
    setLoading(true);
    fetch(`/api/home/search?q=${encodeURIComponent(q.trim())}`)
      .then((r) => r.json())
      .then((j) => j?.ok && setItems(j.data || []))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <div className="space-y-6">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="input-style max-w-md" />
      {loading ? <div className="py-10 text-center"><span className="loader loader-sm" /></div> : items.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">{q ? `No results found for "${q}".` : 'Enter a search term above.'}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((i) => <ItemCard key={i.id} item={i} />)}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Search Products</h1>
      <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm" /></div>}>
        <SearchInner />
      </Suspense>
    </div>
  );
}
