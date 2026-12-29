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
        return <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-800">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><div><h1 className="panel-title">{item.name}</h1><p className="text-xs text-[var(--fg-muted)]">{item.brand_name || '—'} · {item.category_name || '—'} · Unit: {item.unit_name || '—'}</p></div><Link href="/staff/items" className="magic-btn-secondary">Back</Link></div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]"><tr><th className="px-4 py-3">Variant</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Wholesale</th><th className="px-4 py-3">Sell Price</th><th className="px-4 py-3">Branch Stock</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{(item.variants || []).map((v) => (<tr key={v.id}><td className="px-4 py-2.5">{v.name}</td><td className="px-4 py-2.5 font-mono text-xs">{v.sku}</td><td className="px-4 py-2.5">{v.wholesale_price ? `৳${Number(v.wholesale_price).toFixed(2)}` : '—'}</td><td className="px-4 py-2.5 font-medium">৳{Number(v.selling_price).toFixed(2)}</td><td className="px-4 py-2.5 font-medium">{v.branch_stock}</td></tr>))}</tbody>
        </table>
      </div>
    </div>);
}
export default function StaffItemDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><StaffItemInner params={params}/></Suspense>;
}
