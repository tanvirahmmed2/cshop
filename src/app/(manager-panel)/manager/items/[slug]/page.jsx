'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';

function ManagerItemInner({ params }) {
  const { slug } = use(params);
  const [item, setItem] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`/api/manager/items/${slug}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) setItem(j.data);
        else setError(j?.error || 'Product not found.');
      })
      .catch(() => setError('Failed to load product.'));
  }, [slug]);

  if (error) {
    return (
      <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
        {error}
      </div>
    );
  }
  if (!item) return <div className="py-10 text-center"><span className="loader loader-sm" /></div>;

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">{item.name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            {item.brand_name || '—'} · {item.category_name || '—'} · Unit: {item.unit_name || '—'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/manager/discounts" className="magic-btn-secondary">Manage Discounts</Link>
          <Link href="/manager/items" className="magic-btn-secondary">Back</Link>
        </div>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
            <tr>
              <th className="px-4 py-3">Variant</th>
              <th className="px-4 py-3">Barcode</th>
              <th className="px-4 py-3">Cost</th>
              <th className="px-4 py-3">Wholesale</th>
              <th className="px-4 py-3">Selling</th>
              <th className="px-4 py-3">Discount</th>
              <th className="px-4 py-3">Final</th>
              <th className="px-4 py-3">Branch Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(item.variants || []).map((v) => {
              const disc = Number(v.discount || 0);
              const discLabel = disc > 0
                ? (v.discount_type === 'percentage' ? `-${disc}%` : `-৳${disc.toLocaleString()}`)
                : '—';
              const finalP = v.final_price !== undefined ? Number(v.final_price) : Number(v.selling_price || 0);
              return (
                <tr key={v.id}>
                  <td className="px-4 py-3 font-medium">{v.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{v.barcode || '—'}</td>
                  <td className="px-4 py-3">৳{Number(v.cost_price || 0).toFixed(2)}</td>
                  <td className="px-4 py-3">{v.wholesale_price ? `৳${Number(v.wholesale_price).toFixed(2)}` : '—'}</td>
                  <td className="px-4 py-3">৳{Number(v.selling_price || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs">{discLabel}</td>
                  <td className="px-4 py-3 font-medium text-[var(--primary)]">৳{finalP.toFixed(2)}</td>
                  <td className="px-4 py-3">{v.branch_stock ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function ManagerItemDetailPage({ params }) {
  return (
    <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm" /></div>}>
      <ManagerItemInner params={params} />
    </Suspense>
  );
}
