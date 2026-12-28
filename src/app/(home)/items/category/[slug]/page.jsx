'use client';
import { Suspense, use, useEffect, useState } from 'react';
import ItemCard from '@/components/home/cards/Item';

function CategoryItemsInner({ params }) {
  const { slug } = use(params);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(`/api/home/items/category/${encodeURIComponent(slug)}`).then((r) => r.json()).then((j) => j?.ok && setData(j.data)).finally(() => setLoading(false));
  }, [slug]);
  if (loading) return <div className="py-12 text-center"><span className="loader loader-sm" /></div>;
  if (!data?.category) return <p className="text-sm text-[var(--fg-muted)]">Category not found.</p>;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">{data.category.name}</h1>
        {data.category.description ? <p className="text-sm text-[var(--fg-muted)]">{data.category.description}</p> : null}
      </div>
      {(data.items || []).length === 0 ? <p className="text-sm text-[var(--fg-muted)]">No products in this category yet.</p> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">{data.items.map((i) => <ItemCard key={i.id} item={i} />)}</div>
      )}
    </div>
  );
}

export default function CategoryDetailPage({ params }) {
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10">
      <Suspense fallback={<div className="py-12 text-center"><span className="loader loader-sm" /></div>}>
        <CategoryItemsInner params={params} />
      </Suspense>
    </div>
  );
}
