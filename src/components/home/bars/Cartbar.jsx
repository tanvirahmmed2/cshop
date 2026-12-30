'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { BiCart, BiMinus, BiPlus, BiTrash, BiX } from 'react-icons/bi';
import { Context } from '../Context';

const Cartbar = () => {
  const {
    cartBar,
    setCartBar,
    cart = [],
    cartCount = 0,
    cartSubtotal = 0,
    cartSavings = 0,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    user,
  } = useContext(Context);

  if (!cartBar) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={() => setCartBar(false)}
    >
      <aside
        className="w-80 sm:w-96 bg-[var(--bg)] text-[var(--fg)] border-l border-[var(--border)] h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
        aria-label="Shopping cart"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4 shrink-0">
          <div className="flex items-center gap-2">
            <BiCart className="text-xl text-[var(--primary)]" />
            <h2 className="text-base font-medium">Cart ({cartCount})</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartBar(false)}
            className="text-2xl text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            aria-label="Close cart"
          >
            <BiX />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <BiCart className="text-4xl text-[var(--fg-subtle)]" />
              <p className="text-sm text-[var(--fg-muted)]">Your cart is empty.</p>
              <Link
                href="/products"
                onClick={() => setCartBar(false)}
                className="magic-btn-primary text-xs inline-flex"
              >
                Browse Products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {cart.map((item) => {
                const unitPrice = Number(item.price || 0);
                const compareAt = item.compare_at_price ? Number(item.compare_at_price) : null;
                const hasDisc = Boolean(compareAt && compareAt > unitPrice);
                const lineTotal = unitPrice * Number(item.quantity || 1);

                return (
                  <li key={item.key} className="py-3.5 first:pt-0 flex gap-3">
                    <Link
                      href={`/products/${item.slug}`}
                      onClick={() => setCartBar(false)}
                      className="h-16 w-16 shrink-0 rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden flex items-center justify-center"
                    >
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BiCart className="text-xl text-[var(--fg-subtle)]" />
                      )}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.slug}`}
                            onClick={() => setCartBar(false)}
                            className="block text-sm font-medium text-[var(--fg)] hover:text-[var(--primary)] truncate"
                          >
                            {item.name}
                          </Link>
                          {item.variant_count > 1 && item.variant_name ? (
                            <p className="text-xs text-[var(--fg-subtle)] truncate">{item.variant_name}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.key)}
                          className="text-[var(--fg-subtle)] hover:text-red-600 p-0.5 cursor-pointer shrink-0"
                          aria-label={`Remove ${item.name}`}
                        >
                          <BiTrash className="text-base" />
                        </button>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs font-medium text-[var(--primary)]">
                          ৳{unitPrice.toLocaleString()}
                        </span>
                        {hasDisc ? (
                          <span className="text-[11px] text-[var(--fg-subtle)] line-through">
                            ৳{compareAt.toLocaleString()}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="inline-flex items-center rounded border border-[var(--border)]">
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, Number(item.quantity) - 1)}
                            className="h-6 w-6 flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <BiMinus className="text-xs" />
                          </button>
                          <span className="w-7 text-center text-xs text-[var(--fg)]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQuantity(item.key, Number(item.quantity) + 1)}
                            className="h-6 w-6 flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <BiPlus className="text-xs" />
                          </button>
                        </div>

                        <span className="text-xs font-medium text-[var(--fg)]">
                          ৳{lineTotal.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cart.length > 0 ? (
          <div className="border-t border-[var(--border)] px-5 py-4 space-y-3 shrink-0">
            <div className="space-y-1 text-sm">
              {cartSavings > 0 ? (
                <div className="flex items-center justify-between text-xs text-[var(--secondary)]">
                  <span>You save</span>
                  <span>-৳{cartSavings.toLocaleString()}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between font-medium">
                <span>Subtotal</span>
                <span className="text-[var(--primary)]">৳{cartSubtotal.toLocaleString()}</span>
              </div>
              <p className="text-[11px] text-[var(--fg-subtle)]">
                Saved locally in your browser.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={clearCart}
                className="rounded-md border border-[var(--border)] px-3 py-2 text-xs text-[var(--fg)] hover:border-red-600 hover:text-red-600 cursor-pointer"
              >
                Clear Cart
              </button>
              <Link
                href={user?.id ? '/checkout' : '/user-auth/signin?next=/checkout'}
                onClick={() => setCartBar(false)}
                className="magic-btn-primary text-xs inline-flex items-center justify-center"
              >
                {user?.id ? 'Checkout' : 'Sign In to Checkout'}
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
};

export default Cartbar;
