'use client';

import { Suspense, use, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { BiHeart, BiSolidHeart } from 'react-icons/bi';
import { Context } from '@/components/home/Context';
import SameCatgProducts from '@/components/home/pages/SameCatgProducts';
import RichTextContent from '@/components/ui/RichTextContent';

function ProductDetailInner({ params }) {
  const { slug } = use(params);
  const ctx = useContext(Context);
  const [product, setProduct] = useState(null);
  const [activeImage, setActiveImage] = useState('');
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/home/items/${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok && j.data) {
          setProduct(j.data);
          setActiveImage(j.data.images?.[0]?.image_url || '');
          const vars = Array.isArray(j.data.variants) ? j.data.variants : [];
          // Auto-select the only variant for single-variant products; require user choice for multi-variant
          setSelectedVariant(vars.length === 1 ? vars[0] : (vars.find((v) => v.is_default) || vars[0] || null));
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="w-full py-20 flex justify-center"><span className="loader loader-md" /></div>;
  if (!product) {
    return (
      <div className="w-full px-4 lg:px-8 py-16 text-center space-y-3">
        <h1 className="text-xl font-medium text-[var(--fg)]">Product not found</h1>
        <Link href="/products" className="magic-btn-primary inline-flex">Browse All Products</Link>
      </div>
    );
  }

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const hasMultipleVariants = variants.length > 1;
  const activeVar = hasMultipleVariants ? selectedVariant : (variants[0] || null);
  const originalPrice = Number(activeVar?.selling_price || 0);
  const price = activeVar?.final_price !== undefined ? Number(activeVar.final_price) : originalPrice;
  const compareAt = activeVar?.compare_at_price ? Number(activeVar.compare_at_price) : (originalPrice > price ? originalPrice : null);
  const discVal = Number(activeVar?.discount || 0);
  const discBadge = compareAt && compareAt > price
    ? (activeVar?.discount_type === 'percentage' ? `-${discVal}%` : `-৳${Number(activeVar?.discount_amount || discVal).toLocaleString()}`)
    : '';
  const liveStock = ctx?.getLiveStock
    ? ctx.getLiveStock(activeVar?.id, activeVar?.available_stock)
    : Number(activeVar?.available_stock || 0);
  const stock = Number(liveStock ?? 0);
  const isOutOfStock = stock <= 0;
  const cartQty = (ctx?.cart || []).reduce(
    (sum, it) => (it.variant_id === activeVar?.id ? sum + Number(it.quantity || 0) : sum),
    0
  );
  const maxAddable = Math.max(stock - cartQty, 0);
  const maxSelectable = Math.max(maxAddable, 1);
  const safeQty = Math.min(Math.max(1, Number(quantity) || 1), maxSelectable);
  const saved = Boolean(ctx?.isWishlisted?.(product.id, activeVar?.id || null));

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-10">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
        <Link href="/" className="hover:text-[var(--primary)]">Home</Link>
        <span>/</span>
        <Link href="/products" className="hover:text-[var(--primary)]">Products</Link>
        {product.category_slug ? (
          <>
            <span>/</span>
            <Link href={`/category/${product.category_slug}`} className="hover:text-[var(--primary)]">{product.category_name}</Link>
          </>
        ) : null}
        <span>/</span>
        <span className="text-[var(--fg)]">{product.name}</span>
      </div>

      <div className="w-full grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-3">
          <div className="magic-card aspect-square w-full overflow-hidden flex items-center justify-center bg-[var(--bg)]">
            {activeImage ? (
              <img src={activeImage} alt={product.name} className="h-full w-full object-contain" />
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
                  className={`aspect-square rounded-md border overflow-hidden cursor-pointer ${activeImage === img.image_url ? 'border-[var(--primary)]' : 'border-[var(--border)]'}`}
                >
                  <img src={img.image_url} alt={img.alt_text || product.name} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2 text-xs text-[var(--fg-muted)]">
              {product.category_name ? <span>{product.category_name}</span> : null}
              {product.brand_name ? <span className="magic-pill-secondary">{product.brand_name}</span> : null}
            </div>
            <h1 className="text-2xl md:text-3xl font-medium text-[var(--fg)]">{product.name}</h1>
          </div>

          <div className="flex items-baseline gap-3 flex-wrap">
            <span className="text-3xl font-medium text-[var(--primary)]">৳{price.toLocaleString()}</span>
            {compareAt && compareAt > price ? (
              <>
                <span className="text-base text-[var(--fg-subtle)] line-through">৳{compareAt.toLocaleString()}</span>
                {discBadge ? <span className="rounded bg-emerald-500 px-2 py-0.5 text-xs font-medium text-white">{discBadge}</span> : null}
              </>
            ) : null}
            <span className={`text-xs rounded border px-2 py-0.5 ${stock > 0 ? 'border-[var(--border)] text-emerald-600' : 'border-red-300 text-red-600'}`}>
              {stock > 0 ? `In Stock (${stock})` : 'Out of Stock'}
            </span>
          </div>

          {/* Conditional Variant UI: strictly hidden when product has only 1 active variant */}
          {hasMultipleVariants ? (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-muted)]">Select Variant</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {variants.map((v) => {
                  const vOrig = Number(v.selling_price || 0);
                  const vFinal = v.final_price !== undefined ? Number(v.final_price) : vOrig;
                  const vHasDisc = vOrig > vFinal;
                  const vStock = ctx?.getLiveStock ? ctx.getLiveStock(v.id, v.available_stock) : Number(v.available_stock || 0);
                  const isSelected = activeVar?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariant(v);
                        setQuantity(1);
                        const varImg = (product.images || []).find((img) => img.variant_id === v.id);
                        if (varImg?.image_url) setActiveImage(varImg.image_url);
                      }}
                      className={`rounded-md border p-3 text-left cursor-pointer flex items-center justify-between transition-colors ${
                        isSelected
                          ? 'border-[var(--primary)] bg-[var(--bg)]'
                          : 'border-[var(--border)] hover:border-[var(--primary)]'
                      }`}
                    >
                      <div>
                        <p className="font-medium text-sm text-[var(--fg)]">{v.name}</p>
                        <p className="text-[11px] text-[var(--fg-subtle)]">{vStock > 0 ? `Stock: ${vStock}` : 'Out of Stock'}</p>
                      </div>
                      <div className="text-right">
                        <span className="font-medium text-sm text-[var(--primary)]">৳{vFinal.toLocaleString()}</span>
                        {vHasDisc ? <p className="text-[11px] text-[var(--fg-subtle)] line-through">৳{vOrig.toLocaleString()}</p> : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            {!isOutOfStock ? (
              <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg)]">
                <button
                  type="button"
                  disabled={safeQty <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, Math.min(q, maxSelectable) - 1))}
                  aria-label="Decrease quantity"
                  className="h-9 w-9 flex items-center justify-center text-base text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  −
                </button>
                <input
                  type="number"
                  min={1}
                  max={maxSelectable}
                  value={safeQty}
                  onChange={(e) => {
                    const n = Math.floor(Number(e.target.value) || 1);
                    setQuantity(Math.min(Math.max(1, n), maxSelectable));
                  }}
                  aria-label="Quantity"
                  className="h-9 w-12 bg-transparent text-center text-sm font-medium text-[var(--fg)] outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  disabled={safeQty >= maxAddable}
                  onClick={() => setQuantity((q) => Math.min(maxSelectable, Math.max(1, q) + 1))}
                  aria-label="Increase quantity"
                  className="h-9 w-9 flex items-center justify-center text-base text-[var(--fg)] hover:bg-[var(--surface-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  +
                </button>
              </div>
            ) : null}

            <button
              type="button"
              disabled={!activeVar || isOutOfStock || maxAddable <= 0}
              onClick={() => {
                ctx?.addToCart({
                  product_id: product.id,
                  variant_id: activeVar?.id || null,
                  slug: product.slug,
                  name: product.name,
                  variant_name: hasMultipleVariants ? (activeVar?.name || '') : '',
                  variant_count: variants.length,
                  image_url: activeImage || product.images?.[0]?.image_url || '',
                  price,
                  compare_at_price: compareAt,
                  available_stock: stock,
                }, safeQty);
                setQuantity(1);
              }}
              className="magic-btn-primary text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isOutOfStock ? 'Out of Stock' : maxAddable <= 0 ? 'Max Stock in Cart' : 'Add To Cart'}
            </button>
            <button
              type="button"
              onClick={() => ctx?.toggleWishlist({
                product_id: product.id,
                variant_id: activeVar?.id || null,
              })}
              aria-label="Save to wishlist"
              className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                saved
                  ? 'border-red-400 text-red-500'
                  : 'border-[var(--border)] text-[var(--fg)] hover:border-red-300 hover:text-red-500'
              }`}
            >
              {saved ? <BiSolidHeart className="text-base text-red-500" /> : <BiHeart className="text-base" />}
              <span>{saved ? 'Saved' : 'Wishlist'}</span>
            </button>
          </div>

          {product.description ? (
            <div className="magic-card p-5 space-y-2">
              <h2 className="text-sm font-medium uppercase tracking-wide text-[var(--fg-muted)]">Description</h2>
              <RichTextContent html={product.description} className="text-sm leading-relaxed text-[var(--fg)]" />
            </div>
          ) : null}
        </div>
      </div>

      <SameCatgProducts
        items={product.related}
        categoryName={product.category_name}
        categorySlug={product.category_slug}
      />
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
