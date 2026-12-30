'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { BiCart, BiHeart, BiTrash, BiX } from 'react-icons/bi';
import { Context } from '../Context';

const Wishlist = () => {
  const {
    wishlistBar,
    setWishlistBar,
    wishlist = [],
    wishlistCount = 0,
    removeFromWishlist,
    addToCart,
    user,
  } = useContext(Context);

  if (!wishlistBar) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setWishlistBar(false)}>
      <aside
        className="w-80 sm:w-96 bg-[var(--bg)] text-[var(--fg)] border-l border-[var(--border)] h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
        aria-label="Wishlist"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4 shrink-0">
          <div className="flex items-center gap-2">
            <BiHeart className="text-xl text-[var(--primary)]" />
            <h2 className="text-base font-medium">Wishlist ({wishlistCount})</h2>
          </div>
          <button
            type="button"
            onClick={() => setWishlistBar(false)}
            className="text-2xl text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            aria-label="Close wishlist"
          >
            <BiX />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {!user ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <BiHeart className="text-4xl text-[var(--fg-subtle)]" />
              <p className="text-sm text-[var(--fg-muted)]">Sign in to view and save products to your wishlist.</p>
              <Link
                href="/user-auth/signin"
                onClick={() => setWishlistBar(false)}
                className="magic-btn-primary text-xs inline-flex"
              >
                Sign In
              </Link>
            </div>
          ) : wishlist.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <BiHeart className="text-4xl text-[var(--fg-subtle)]" />
              <p className="text-sm text-[var(--fg-muted)]">Your wishlist is empty.</p>
              <Link
                href="/products"
                onClick={() => setWishlistBar(false)}
                className="magic-btn-primary text-xs inline-flex"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {wishlist.map((item) => {
                const price = Number(item.price || 0);
                const compareAt = item.compare_at_price ? Number(item.compare_at_price) : null;
                const hasDisc = Boolean(compareAt && compareAt > price);

                return (
                  <li key={item.id} className="py-3.5 first:pt-0 flex gap-3">
                    <Link
                      href={`/products/${item.product_slug}`}
                      onClick={() => setWishlistBar(false)}
                      className="h-16 w-16 shrink-0 rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden flex items-center justify-center"
                    >
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <BiHeart className="text-xl text-[var(--fg-subtle)]" />
                      )}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.product_slug}`}
                            onClick={() => setWishlistBar(false)}
                            className="block text-sm font-medium text-[var(--fg)] hover:text-[var(--primary)] truncate"
                          >
                            {item.product_name}
                          </Link>
                          {Number(item.variant_count || 1) > 1 && item.variant_name ? (
                            <p className="text-xs text-[var(--fg-subtle)] truncate">{item.variant_name}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromWishlist(item.id)}
                          className="text-[var(--fg-subtle)] hover:text-red-600 p-0.5 cursor-pointer shrink-0"
                          aria-label={`Remove ${item.product_name}`}
                        >
                          <BiTrash className="text-base" />
                        </button>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs font-medium text-[var(--primary)]">
                          ৳{price.toLocaleString()}
                        </span>
                        {hasDisc ? (
                          <span className="text-[11px] text-[var(--fg-subtle)] line-through">
                            ৳{compareAt.toLocaleString()}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        disabled={item.available_stock !== undefined && Number(item.available_stock) <= 0}
                        onClick={() => addToCart({
                          product_id: item.product_id,
                          variant_id: item.variant_id || item.resolved_variant_id || null,
                          slug: item.product_slug,
                          name: item.product_name,
                          variant_name: Number(item.variant_count || 1) > 1 ? (item.variant_name || '') : '',
                          variant_count: item.variant_count || 1,
                          image_url: item.image_url || '',
                          price,
                          compare_at_price: hasDisc ? compareAt : null,
                          available_stock: item.available_stock,
                        }, 1)}
                        className="inline-flex items-center gap-1 rounded border border-[var(--primary)] px-2.5 py-1 text-[11px] font-medium text-[var(--primary)] hover:bg-[var(--primary)] hover:text-white transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <BiCart className="text-xs" />
                        {item.available_stock !== undefined && Number(item.available_stock) <= 0 ? 'Out of Stock' : 'Add To Cart'}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {user ? (
          <div className="border-t border-[var(--border)] px-5 py-4 shrink-0">
            <Link
              href={`/user/${user.id}/wishlist`}
              onClick={() => setWishlistBar(false)}
              className="magic-btn-primary text-xs w-full inline-flex items-center justify-center"
            >
              Open Full Wishlist
            </Link>
          </div>
        ) : null}
      </aside>
    </div>
  );
};

export default Wishlist;
