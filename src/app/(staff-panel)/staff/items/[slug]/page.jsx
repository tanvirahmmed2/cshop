'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function StaffItemInner({ params }) {
    const { slug } = use(params);
    const [item, setItem] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/staff/items/${slug}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setItem(j.data);
            else
                setError(j?.error || 'Product not found.');
        });
    }, [slug]);
    if (error)
        return <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><div><h1 className="text-2xl font-semibold">{item.name}</h1><p className="text-xs text-[var(--fg-muted)]">{item.brand_name || '—'} · {item.category_name || '—'} · Unit: {item.unit_name || '—'}</p></div><Link href="/staff/items" className="magic-btn-secondary">Back</Link></div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Variant</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Wholesale</th><th className="px-4 py-3">Sell Price</th><th className="px-4 py-3">Branch Stock</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{(item.variants || []).map((v) => (<tr key={v.id}><td className="px-4 py-2.5">{v.name}</td><td className="px-4 py-2.5 font-mono text-xs">{v.sku}</td><td className="px-4 py-2.5">{v.wholesale_price ? `৳${Number(v.wholesale_price).toFixed(2)}` : '—'}</td><td className="px-4 py-2.5 font-medium">৳{Number(v.selling_price).toFixed(2)}</td><td className="px-4 py-2.5 font-semibold">{v.branch_stock}</td></tr>))}</tbody>
        </table>
      </div>
    </div>);
}
export default function StaffItemDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><StaffItemInner params={params}/></Suspense>;
}
