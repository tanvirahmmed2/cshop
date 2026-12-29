'use client';

import { useContext, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { BiChevronDown, BiPackage } from 'react-icons/bi';
import { Context } from '../Context';

const Minibar = () => {
  const ctx = useContext(Context);
  const categories = useMemo(
    () => (Array.isArray(ctx?.categories) ? ctx.categories : []),
    [ctx?.categories]
  );

  const [activeSlug, setActiveSlug] = useState(null);
  const [productsByCategory, setProductsByCategory] = useState({});
  const [loadingSlug, setLoadingSlug] = useState(null);
  const fetchedRef = useRef(new Set());

  const { topCategories, childrenByParent } = useMemo(() => {
    const active = categories.filter((c) => c.is_active !== false);
    const byParent = new Map();
    const tops = [];
    for (const cat of active) {
      if (cat.parent_id) {
        const list = byParent.get(cat.parent_id) || [];
        list.push(cat);
        byParent.set(cat.parent_id, list);
      } else {
        tops.push(cat);
      }
    }
    return { topCategories: tops, childrenByParent: byParent };
  }, [categories]);

  const activeCategory = useMemo(
    () => topCategories.find((c) => c.slug === activeSlug) || null,
    [topCategories, activeSlug]
  );

  const activeSubCategories = activeCategory
    ? childrenByParent.get(activeCategory.id) || []
    : [];

  const activeProducts = activeSlug ? productsByCategory[activeSlug] || [] : [];

  function openCategory(cat) {
    setActiveSlug(cat.slug);
    if (fetchedRef.current.has(cat.slug)) return;
    fetchedRef.current.add(cat.slug);
    setLoadingSlug(cat.slug);

    fetch(`/api/home/items?category=${encodeURIComponent(cat.slug)}&limit=6`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && Array.isArray(j.data)) {
          setProductsByCategory((prev) => ({ ...prev, [cat.slug]: j.data }));
        }
      })
      .catch(() => {
        fetchedRef.current.delete(cat.slug);
      })
      .finally(() => {
        setLoadingSlug((prev) => (prev === cat.slug ? null : prev));
      });
  }

  function closeMenu() {
    setActiveSlug(null);
  }

  return (
    <div
      className="relative w-full border-b border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
      onMouseLeave={closeMenu}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 text-sm">
        <Link
          href="/products"
          onMouseEnter={closeMenu}
          className="shrink-0 rounded-md px-3 py-1.5 font-medium hover:bg-[var(--surface-hover)] hover:text-[var(--primary)] transition-colors"
        >
          Products
        </Link>
        <Link
          href="/vouchers"
          onMouseEnter={closeMenu}
          className="shrink-0 rounded-md px-3 py-1.5 font-medium hover:bg-[var(--surface-hover)] hover:text-[var(--primary)] transition-colors"
        >
          Vouchers
        </Link>

        {topCategories.length > 0 ? (
          <span className="mx-1 h-4 w-px shrink-0 bg-[var(--border)]" aria-hidden="true" />
        ) : null}

        {topCategories.map((cat) => {
          const isOpen = activeSlug === cat.slug;
          const hasChildren = (childrenByParent.get(cat.id) || []).length > 0;
          return (
            <div
              key={cat.id}
              onMouseEnter={() => openCategory(cat)}
              className="shrink-0"
            >
              <Link
                href={`/category/${cat.slug}`}
                onFocus={() => openCategory(cat)}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium transition-colors ${
                  isOpen
                    ? 'bg-[var(--surface-hover)] text-[var(--primary)]'
                    : 'hover:bg-[var(--surface-hover)] hover:text-[var(--primary)]'
                }`}
              >
                <span>{cat.name}</span>
                {hasChildren ? (
                  <BiChevronDown
                    className={`text-base transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                ) : null}
              </Link>
            </div>
          );
        })}
      </div>

      {activeCategory ? (
        <div className="absolute left-0 right-0 top-full z-30 border-b border-[var(--border)] bg-[var(--surface)] shadow-lg">
          <div className="mx-auto max-w-7xl px-4 py-4 space-y-4">
            {/* Subcategories on top */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  {activeCategory.name}
                </span>
                {activeSubCategories.length > 0 ? (
                  activeSubCategories.map((sub) => (
                    <Link
                      key={sub.id}
                      href={`/category/${sub.slug}`}
                      onClick={closeMenu}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-medium hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
                    >
                      {sub.name}
                    </Link>
                  ))
                ) : (
                  <span className="text-xs text-[var(--fg-subtle)]">No subcategories</span>
                )}
              </div>
              <Link
                href={`/category/${activeCategory.slug}`}
                onClick={closeMenu}
                className="text-xs font-medium text-[var(--primary)] hover:underline"
              >
                View all in {activeCategory.name} →
              </Link>
            </div>

            {/* Products on bottom */}
            <div>
              {loadingSlug === activeCategory.slug ? (
                <div className="flex items-center gap-2 py-4 text-xs text-[var(--fg-muted)]">
                  <span className="loader loader-sm" />
                  <span>Loading products...</span>
                </div>
              ) : activeProducts.length === 0 ? (
                <p className="py-3 text-xs text-[var(--fg-muted)]">
                  No products found in this category yet.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                  {activeProducts.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      onClick={closeMenu}
                      className="group flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 hover:border-[var(--primary)] transition-colors"
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-md bg-[var(--surface-muted)] flex items-center justify-center">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.alt_text || item.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <BiPackage className="text-2xl text-[var(--fg-subtle)]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-[var(--fg)] group-hover:text-[var(--primary)]">
                          {item.name}
                        </p>
                        <p className="text-xs font-semibold text-[var(--primary)]">
                          ৳{Number(item.price || 0).toLocaleString()}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default Minibar;
