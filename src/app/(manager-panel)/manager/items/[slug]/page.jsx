'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerItemInner({ params }) {
    const { slug } = use(params);
    const [item, setItem] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/items/${slug}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setItem(j.data);
            else
                setError(j?.error || 'Product not found.');
        }).catch(() => setError('Failed to load product.'));
    }, [slug]);
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{item.name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{item.brand_name || '—'} · {item.category_name || '—'} · Unit: {item.unit_name || '—'}</p>
        </div>
        <Link href="/manager/items" className="magic-btn-secondary">Back</Link>
      </div>
      {item.short_description ? <div className="magic-card p-5 text-sm">{item.short_description}</div> : null}
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr><th className="px-4 py-3">Variant</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Purchase</th><th className="px-4 py-3">Wholesale</th><th className="px-4 py-3">Selling</th><th className="px-4 py-3">Branch Stock</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(item.variants || []).map((v) => (<tr key={v.id}><td className="px-4 py-3 font-medium">{v.variant_name}</td><td className="px-4 py-3 font-mono text-xs">{v.sku}</td><td className="px-4 py-3">৳{Number(v.purchase_price || 0).toFixed(2)}</td><td className="px-4 py-3">৳{Number(v.wholesale_price || 0).toFixed(2)}</td><td className="px-4 py-3 font-semibold">৳{Number(v.selling_price || 0).toFixed(2)}</td><td className="px-4 py-3">{v.stock_qty}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function ManagerItemDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerItemInner params={params}/></Suspense>;
}
