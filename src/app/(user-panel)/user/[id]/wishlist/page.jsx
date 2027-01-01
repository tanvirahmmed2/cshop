'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BiCart, BiHeart, BiPackage, BiTrash } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';

const CART_STORAGE_KEY = 'cshop-cart';

function syncLocalCart(item) {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    const prev = raw ? JSON.parse(raw) : [];
    const list = Array.isArray(prev) ? prev : [];
    const key = String(item.variant_id || item.product_id);
    const existing = list.find((i) => i.key === key);
    const next = existing
      ? list.map((i) => (i.key === key ? { ...i, quantity: Math.min(Number(i.quantity || 1) + 1, Number(item.available_stock || 999)) } : i))
      : [...list, {
          key,
          product_id: item.product_id,
          variant_id: item.variant_id,
          slug: item.product_slug,
          name: item.product_name,
          variant_name: Number(item.variant_count || 1) > 1 ? (item.variant_name || '') : '',
          variant_count: Number(item.variant_count || 1),
          image_url: item.image_url || '',
          price: Number(item.price || 0),
          compare_at_price: item.compare_at_price ? Number(item.compare_at_price) : null,
          available_stock: Number(item.available_stock || 0),
          quantity: 1,
        }];
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new StorageEvent('storage', { key: 'cshop-cart' }));
  } catch { }
}

export default function UserWishlistPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/user/wishlist');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) setRows(Array.isArray(j.data) ? j.data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function remove(id) {
    setBusyId(id);
    try {
      const r = await fetch(`/api/user/wishlist?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) return toast.error(j.error || 'Could not remove item.');
      setRows((prev) => prev.filter((w) => w.id !== id));
      toast.success('Removed from wishlist.');
    } catch {
      toast.error('Network error.');
    } finally {
      setBusyId('');
    }
  }

  async function addToCart(w) {
    const variantId = w.variant_id || w.resolved_variant_id;
    const stock = Number(w.available_stock || 0);
    if (!variantId) return toast.error('Please open the product page to choose a variant.');
    if (stock <= 0) return toast.error(`"${w.product_name}" is currently out of stock.`);

    setBusyId(w.id);
    try {
      const r = await fetch('/api/user/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variant_id: variantId, quantity: 1 }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) return toast.error(j.error || 'Could not add item to cart.');
      syncLocalCart({ ...w, variant_id: variantId });
      toast.success(`Added "${w.product_name}" to cart.`);
    } catch {
      toast.error('Network error.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="panel-title">My Wishlist ({rows.length})</h1>
          <p className="text-sm text-[var(--fg-muted)]">Saved products — add available items straight to your cart.</p>
        </div>
        <Link href="/products" className="magic-btn-secondary text-xs">Browse Products</Link>
      </div>

      {loading ? (
        <div className="py-12 text-center"><span className="loader loader-sm" /></div>
      ) : rows.length === 0 ? (
        <div className="magic-card p-10 text-center space-y-3">
          <BiHeart className="text-4xl text-[var(--fg-subtle)] mx-auto" />
          <p className="text-sm text-[var(--fg-muted)]">Your wishlist is empty.</p>
          <Link href="/products" className="magic-btn-primary text-xs inline-flex">Explore Products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {rows.map((w) => {
            const price = Number(w.price || 0);
            const compareAt = w.compare_at_price ? Number(w.compare_at_price) : null;
            const hasDisc = Boolean(compareAt && compareAt > price);
            const discVal = Number(w.discount || 0);
            const savePct = hasDisc
              ? (w.discount_type === 'percentage' && discVal > 0
                ? Math.round(discVal)
                : Math.round(((compareAt - price) / compareAt) * 100))
              : 0;
            const stock = Number(w.available_stock || 0);
            const isOutOfStock = stock <= 0;
            const showVariant = Number(w.variant_count || 1) > 1 && w.variant_name;

            return (
              <div
                key={w.id}
                className="group flex flex-col justify-between gap-2.5 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 hover:border-[var(--primary)] transition-colors"
              >
                <div className="relative aspect-square w-full overflow-hidden flex items-center justify-center bg-[var(--bg)]">
                  <Link href={`/products/${w.product_slug}`} className="h-full w-full flex items-center justify-center">
                    {w.image_url ? (
                      <img
                        src={w.image_url}
                        alt={w.product_name}
                        className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <BiPackage className="text-4xl text-[var(--fg-subtle)]" />
                    )}
                  </Link>

                  <button
                    type="button"
                    disabled={busyId === w.id}
                    onClick={() => remove(w.id)}
                    aria-label={`Remove ${w.product_name} from wishlist`}
                    title="Remove from wishlist"
                    className="absolute left-0 top-0 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--bg)] text-[var(--fg-muted)] hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <BiTrash className="text-sm" />
                  </button>

                  {hasDisc && savePct > 0 ? (
                    <span className="absolute right-0 top-0 rounded bg-emerald-500 px-2 py-0.5 text-[11px] font-medium text-white pointer-events-none">
                      Save {savePct}%
                    </span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="space-y-0.5">
                    {w.category_name || showVariant ? (
                      <p className="text-[11px] text-[var(--fg-subtle)] truncate">
                        {[w.category_name, showVariant ? w.variant_name : null].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                    <Link
                      href={`/products/${w.product_slug}`}
                      className="text-sm font-medium text-[var(--fg)] line-clamp-2 min-h-[2.5rem] hover:text-[var(--primary)] transition-colors"
                    >
                      {w.product_name}
                    </Link>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-medium text-[var(--primary)]">৳{price.toLocaleString()}</span>
                      {hasDisc ? (
                        <span className="text-xs text-[var(--fg-subtle)] line-through">৳{compareAt.toLocaleString()}</span>
                      ) : null}
                    </div>
                    <span className={`text-[11px] ${isOutOfStock ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      {isOutOfStock ? 'Out of Stock' : `In Stock (${stock})`}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isOutOfStock || busyId === w.id}
                    onClick={() => addToCart(w)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-[var(--primary)] bg-[var(--bg)] px-3 py-2 text-sm font-medium text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <BiCart className="text-base" />
                    <span>{isOutOfStock ? 'Out of Stock' : 'Add To Cart'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
