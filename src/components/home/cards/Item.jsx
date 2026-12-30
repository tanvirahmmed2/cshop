'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { BiCart, BiHeart, BiPackage, BiSolidHeart } from 'react-icons/bi';
import { Context } from '../Context';

export default function ItemCard({ item }) {
  const ctx = useContext(Context);
  if (!item) return null;

  const price = Number(item.price ?? item.final_price ?? item.selling_price ?? 0);
  const compareAt = item.compare_at_price ? Number(item.compare_at_price) : null;
  const hasDiscount = Boolean(compareAt && compareAt > price && price >= 0);
  const discVal = Number(item.discount || 0);
  const savePct = hasDiscount
    ? (item.discount_type === 'percentage' && discVal > 0
      ? Math.round(discVal)
      : Math.round(((compareAt - price) / compareAt) * 100))
    : 0;
  const variantId = item.default_variant_id || item.variant_id || null;
  const variantCount = Number(item.variant_count || 1);
  const stock = ctx?.getLiveStock
    ? ctx.getLiveStock(variantId, item.available_stock)
    : (item.available_stock !== undefined ? Number(item.available_stock) : undefined);
  const isOutOfStock = stock !== undefined && stock <= 0;
  const saved = Boolean(ctx?.isWishlisted?.(item.id, variantId));

  function handleAddToCart() {
    if (isOutOfStock) return;
    ctx?.addToCart({
      product_id: item.id,
      variant_id: variantId,
      slug: item.slug,
      name: item.name,
      variant_name: variantCount > 1 ? (item.variant_name || '') : '',
      variant_count: variantCount,
      image_url: item.image_url || '',
      price,
      compare_at_price: hasDiscount ? compareAt : null,
      available_stock: stock,
    }, 1);
  }

  function handleToggleWishlist(e) {
    e.preventDefault();
    e.stopPropagation();
    ctx?.toggleWishlist({
      product_id: item.id,
      variant_id: variantId,
    });
  }

  return (
    <div className="group flex flex-col justify-between gap-2.5 md:gap-3 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 md:p-4 hover:border-[var(--primary)] transition-colors">
      <div className="relative aspect-square w-full overflow-hidden flex items-center justify-center bg-[var(--bg)]">
        <Link href={`/products/${item.slug}`} className="h-full w-full flex items-center justify-center">
          {item.image_url ? (
            <img
              src={item.image_url}
              alt={item.name}
              className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <BiPackage className="text-4xl text-[var(--fg-subtle)]" />
          )}
        </Link>

        <button
          type="button"
          onClick={handleToggleWishlist}
          aria-label={saved ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
          title={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          className="absolute left-0 top-0 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-red-500 hover:border-red-300 transition-colors cursor-pointer"
        >
          {saved ? <BiSolidHeart className="text-sm text-red-500" /> : <BiHeart className="text-sm" />}
        </button>

        {hasDiscount && savePct > 0 ? (
          <span className="absolute right-0 top-0 rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
            Save {savePct}%
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <Link
          href={`/products/${item.slug}`}
          className="text-sm md:text-[15px] font-medium text-[var(--fg)] line-clamp-2 min-h-[2.5rem] md:min-h-[2.75rem] hover:text-[var(--primary)] transition-colors"
        >
          {item.name}
        </Link>

        <div className="flex items-baseline gap-2 flex-wrap">
          <span className="text-base md:text-lg font-medium text-[var(--primary)]">
            ৳{price.toLocaleString()}
          </span>
          {hasDiscount ? (
            <span className="text-sm text-[var(--fg-subtle)] line-through">
              ৳{compareAt.toLocaleString()}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAddToCart}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--primary)] bg-[var(--bg)] px-3 py-2 md:py-2.5 text-sm font-medium text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <BiCart className="text-base" />
          <span>{isOutOfStock ? 'Out of Stock' : 'Add To Cart'}</span>
        </button>
      </div>
    </div>
  );
}
