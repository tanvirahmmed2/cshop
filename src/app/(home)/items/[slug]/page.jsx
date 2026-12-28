'use client';

import { Suspense, use, useEffect, useState } from 'react';

function ProductDetailInner({ params }) {
  const { slug } = use(params);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/home/items/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((j) => j?.ok && setProduct(j.data))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="py-20 text-center"><span className="loader loader-md" /></div>;
  if (!product) return <div className="max-w-4xl mx-auto px-4 py-16 text-center text-[var(--fg-muted)]">Product not found.</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      <div className="magic-card p-6 space-y-4">
        <h1 className="text-3xl font-bold text-[var(--fg)]">{product.name}</h1>
        {product.short_description ? <p className="text-[var(--fg-muted)]">{product.short_description}</p> : null}
        {product.description ? <p className="text-sm leading-relaxed whitespace-pre-line">{product.description}</p> : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
          {(product.variants || []).map((v) => (
            <div key={v.id} className="rounded-lg border border-[var(--border)] p-3 flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">{v.name}</p>
                <p className="text-xs text-[var(--fg-subtle)]">{v.sku} • Stock: {v.available_stock}</p>
              </div>
              <p className="font-semibold text-[var(--primary)]">৳{Number(v.selling_price).toLocaleString()}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ProductDetailPage({ params }) {
  return (
    <Suspense fallback={<div className="py-20 text-center"><span className="loader loader-md" /></div>}>
      <ProductDetailInner params={params} />
    </Suspense>
  );
}
