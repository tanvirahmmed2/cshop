'use client';
import { useEffect, useState } from 'react';
import ItemCard from '@/components/home/cards/Item';

export default function ItemsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/items?limit=48').then((r) => r.json()).then((j) => j?.ok && setItems(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold">All Products</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : items.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No products available yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">{items.map((i) => <ItemCard key={i.id} item={i} />)}</div>
      )}
    </div>
  );
}

