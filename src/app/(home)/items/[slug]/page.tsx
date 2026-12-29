'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import ItemCard from '@/components/home/cards/Item';
import ReviewCard from '@/components/home/cards/Review';

function ProductDetailInner({ params }) {
  const { slug } = use(params) as { slug: string };
  const [product, setProduct] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/home/items/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && j.data) {
          setProduct(j.data);
          setActiveImage(j.data.images?.[0]?.image_url || '');
          setSelectedVariant(j.data.variants?.[0] || null);
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="w-full py-20 flex justify-center"><span className="loader loader-md" /></div>;
  if (!product) {
    return (
      <div className="w-full px-4 lg:px-8 py-16 text-center space-y-3">
        <h1 className="text-xl font-semibold text-[var(--fg)]">Product not found</h1>
        <Link href="/items" className="magic-btn-primary inline-flex">Browse All Products</Link>
      </div>
    );
  }

  const price = Number(selectedVariant?.selling_price || 0);
  const compareAt = selectedVariant?.compare_at_price ? Number(selectedVariant.compare_at_price) : null;
  const stock = Number(selectedVariant?.available_stock || 0);

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-10">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
        <Link href="/" className="hover:text-[var(--primary)]">Home</Link>
        <span>/</span>
        <Link href="/items" className="hover:text-[var(--primary)]">Products</Link>
        {product.category_slug ? (
          <>
            <span>/</span>
            <Link href={`/items/category/${product.category_slug}`} className="hover:text-[var(--primary)]">{product.category_name}</Link>
          </>
        ) : null}
        <span>/</span>
        <span className="text-[var(--fg)]">{product.name}</span>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-3">
          <div className="magic-card aspect-square w-full overflow-hidden flex items-center justify-center bg-[var(--surface-muted)]">
            {activeImage ? (
              <img src={activeImage} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm text-[var(--fg-subtle)]">No product image</span>
            )}
          </div>
          {(product.images || []).length > 1 ? (
            <div className="grid grid-cols-5 gap-2">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  className={`aspect-square rounded-md border overflow-hidden cursor-pointer ${
                    activeImage === img.image_url ? 'border-[var(--primary)]' : 'border-[var(--border)]'
                  }`}
                >
                  <img src={img.image_url} alt={img.alt_text || product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              {product.category_name ? <span className="magic-pill magic-pill-primary">{product.category_name}</span> : null}
              {product.brand_name ? <span className="magic-pill magic-pill-secondary">{product.brand_name}</span> : null}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-[var(--fg)]">{product.name}</h1>
            {product.short_description ? <p className="text-sm text-[var(--fg-muted)]">{product.short_description}</p> : null}
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-[var(--primary)]">৳{price.toLocaleString()}</span>
            {compareAt && compareAt > price ? (
              <span className="text-base text-[var(--fg-subtle)] line-through">৳{compareAt.toLocaleString()}</span>
            ) : null}
            <span className={stock > 0 ? 'magic-pill magic-pill-secondary' : 'magic-pill'}>
              {stock > 0 ? `In Stock (${stock})` : 'Out of Stock'}
            </span>
          </div>

          {(product.variants || []).length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Select Variant</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariant(v)}
                    className={`magic-card p-3 text-left cursor-pointer flex items-center justify-between ${
                      selectedVariant?.id === v.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : ''
                    }`}
                  >
                    <div>
                      <p className="font-medium text-sm">{v.name}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)]">SKU: {v.sku} • Stock: {v.available_stock}</p>
                    </div>
                    <span className="font-semibold text-sm text-[var(--primary)]">৳{Number(v.selling_price).toLocaleString()}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {product.description ? (
            <div className="magic-card p-5 space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--fg-muted)]">Description</h2>
              <p className="text-sm leading-relaxed text-[var(--fg)] whitespace-pre-line">{product.description}</p>
            </div>
          ) : null}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-[var(--fg)]">Customer Reviews ({(product.reviews || []).length})</h2>
        {(product.reviews || []).length === 0 ? (
          <p className="text-sm text-[var(--fg-muted)]">No reviews yet for this product.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {product.reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
          </div>
        )}
      </section>

      {(product.related || []).length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-[var(--fg)]">Related Products</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
            {product.related.map((item) => <ItemCard key={item.id} item={item} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function ProductDetailPage({ params }) {
  return (
    <Suspense fallback={<div className="w-full py-20 flex justify-center"><span className="loader loader-md" /></div>}>
      <ProductDetailInner params={params} />
    </Suspense>
  );
}
