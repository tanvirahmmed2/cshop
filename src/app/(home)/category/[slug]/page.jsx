'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import ItemCard from '@/components/home/cards/Item';
import RichTextContent from '@/components/ui/RichTextContent';
function CategoryItemsInner({ params }) {
    const { slug } = use(params);
    const [data, setData] = useState(null);
    const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
    const [sort, setSort] = useState('featured');
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        setLoading(true);
        fetch(`/api/home/items/category/${encodeURIComponent(slug)}?page=${page}&limit=12&sort=${sort}`)
            .then((r) => r.json())
            .then((j) => {
            if (j?.ok) {
                setData(j.data);
                setMeta(j.meta || { page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
            }
        })
            .finally(() => setLoading(false));
    }, [slug, page, sort]);
    if (loading)
        return <div className="py-16 flex justify-center"><span className="loader loader-md"/></div>;
    if (!data?.category) {
        return (<div className="magic-card p-10 text-center space-y-3">
        <p className="text-base font-medium">Category not found.</p>
        <Link href="/category" className="magic-btn-primary inline-flex">All Categories</Link>
      </div>);
    }
    return (<div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{data.category.name}</h1>
          {data.category.description ? <RichTextContent html={data.category.description} className="text-sm text-[var(--fg-muted)] mt-1" /> : null}
          <p className="text-xs text-[var(--fg-subtle)] mt-1">{meta.total} products</p>
        </div>
        <select value={sort} onChange={(e) => { setPage(1); setSort(e.target.value); }} className="input-style min-w-0 w-auto py-2 text-sm">
          <option value="featured">Sort: Featured</option>
          <option value="newest">Sort: Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name: A → Z</option>
        </select>
      </div>

      {(data.items || []).length === 0 ? (<p className="text-sm text-[var(--fg-muted)]">No products in this category yet.</p>) : (<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {data.items.map((i) => <ItemCard key={i.id} item={i}/>)}
        </div>)}

      {meta.totalPages > 1 ? (<div className="magic-card px-4 py-3 flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {meta.page} of {meta.totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={!meta.hasPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={!meta.hasNext} onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>) : null}
    </div>);
}
export default function CategoryDetailPage({ params }) {
    return (<div className="w-full flex-1 px-4 lg:px-8 py-8">
      <Suspense fallback={<div className="py-16 flex justify-center"><span className="loader loader-md"/></div>}>
        <CategoryItemsInner params={params}/>
      </Suspense>
    </div>);
}
