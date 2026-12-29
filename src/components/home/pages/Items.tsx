'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { BiFilterAlt, BiX } from 'react-icons/bi';
import ItemCard from '../cards/Item';

export default function ItemsCatalog() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 12, total: 0, totalPages: 1, hasPrev: false, hasNext: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [brand, setBrand] = useState(searchParams.get('brand') || '');
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [featured, setFeatured] = useState(searchParams.get('featured') === 'true');
  const [inStock, setInStock] = useState(searchParams.get('in_stock') === 'true');
  const [sort, setSort] = useState(searchParams.get('sort') || 'featured');
  const [limit, setLimit] = useState(Number(searchParams.get('limit') || 12));
  const [page, setPage] = useState(Math.max(1, Number(searchParams.get('page') || 1)));

  useEffect(() => {
    fetch('/api/home/items/category')
      .then((r) => r.json())
      .then((j) => j?.ok && setCategories(j.data || []))
      .catch(() => {});
    fetch('/api/home/brands')
      .then((r) => r.json())
      .then((j) => j?.ok && setBrands(j.data || []))
      .catch(() => {});
  }, []);

  const syncUrlAndFetch = useCallback(async () => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    if (brand) params.set('brand', brand);
    if (minPrice !== '') params.set('min_price', minPrice);
    if (maxPrice !== '') params.set('max_price', maxPrice);
    if (featured) params.set('featured', 'true');
    if (inStock) params.set('in_stock', 'true');
    if (sort && sort !== 'featured') params.set('sort', sort);
    if (limit !== 12) params.set('limit', String(limit));
    if (page > 1) params.set('page', String(page));

    const qs = params.toString();
    router.replace(qs ? `/items?${qs}` : '/items', { scroll: false });

    const apiParams = new URLSearchParams(params);
    apiParams.set('page', String(page));
    apiParams.set('limit', String(limit));
    apiParams.set('sort', sort);

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/home/items?${apiParams.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setItems(Array.isArray(json.data) ? json.data : []);
        setMeta(json.meta || { page, limit, total: 0, totalPages: 1, hasPrev: false, hasNext: false });
      } else {
        setItems([]);
        setError(json.error || 'Could not load products.');
      }
    } catch {
      setError('Network error while loading products.');
    } finally {
      setLoading(false);
    }
  }, [q, category, brand, minPrice, maxPrice, featured, inStock, sort, limit, page, router]);

  useEffect(() => {
    const timer = setTimeout(syncUrlAndFetch, 180);
    return () => clearTimeout(timer);
  }, [syncUrlAndFetch]);

  function resetFilters() {
    setQ('');
    setCategory('');
    setBrand('');
    setMinPrice('');
    setMaxPrice('');
    setFeatured(false);
    setInStock(false);
    setSort('featured');
    setPage(1);
  }

  const activeFiltersCount = [q.trim(), category, brand, minPrice, maxPrice, featured, inStock].filter(Boolean).length;

  function buildPageNumbers() {
    const total = meta.totalPages || 1;
    const current = meta.page || 1;
    const pages = [];
    const start = Math.max(1, current - 2);
    const end = Math.min(total, current + 2);
    if (start > 1) pages.push(1);
    if (start > 2) pages.push('...');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push('...');
    if (end < total) pages.push(total);
    return pages;
  }

  const FilterPanel = (
    <div className="magic-card p-5 space-y-5 h-fit">
      <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--fg)]">Filters</h2>
        {activeFiltersCount > 0 ? (
          <button type="button" onClick={resetFilters} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
            Clear all ({activeFiltersCount})
          </button>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Search</label>
        <input
          type="search"
          value={q}
          onChange={(e) => { setPage(1); setQ(e.target.value); }}
          placeholder="Name, SKU, barcode..."
          className="input-style min-w-0"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Category</label>
        <select
          value={category}
          onChange={(e) => { setPage(1); setCategory(e.target.value); }}
          className="input-style min-w-0"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Brand</label>
        <select
          value={brand}
          onChange={(e) => { setPage(1); setBrand(e.target.value); }}
          className="input-style min-w-0"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.slug}>{b.name}</option>
          ))}
        </select>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Price Range (৳)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            min="0"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => { setPage(1); setMinPrice(e.target.value); }}
            className="input-style min-w-0"
          />
          <input
            type="number"
            min="0"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => { setPage(1); setMaxPrice(e.target.value); }}
            className="input-style min-w-0"
          />
        </div>
      </div>

      <div className="space-y-2.5 border-t border-[var(--border)] pt-4 text-sm text-[var(--fg-muted)]">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={featured}
            onChange={(e) => { setPage(1); setFeatured(e.target.checked); }}
          />
          <span>Featured products only</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={inStock}
            onChange={(e) => { setPage(1); setInStock(e.target.checked); }}
          />
          <span>In stock only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="w-full px-4 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-semibold text-[var(--fg)]">All Products</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            {loading ? 'Loading catalog...' : `Showing ${items.length} of ${meta.total} products`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="lg:hidden magic-btn-secondary py-2 px-3 text-xs cursor-pointer"
          >
            <BiFilterAlt className="text-base" />
            <span>Filters{activeFiltersCount ? ` (${activeFiltersCount})` : ''}</span>
          </button>

          <select
            value={sort}
            onChange={(e) => { setPage(1); setSort(e.target.value); }}
            className="input-style min-w-0 w-auto py-2 text-sm"
            aria-label="Sort products"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A → Z</option>
            <option value="name_desc">Name: Z → A</option>
          </select>

          <select
            value={limit}
            onChange={(e) => { setPage(1); setLimit(Number(e.target.value)); }}
            className="input-style min-w-0 w-auto py-2 text-sm"
            aria-label="Items per page"
          >
            <option value={12}>12 / page</option>
            <option value={24}>24 / page</option>
            <option value={36}>36 / page</option>
            <option value={48}>48 / page</option>
          </select>
        </div>
      </div>

      {activeFiltersCount > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          {q.trim() ? (
            <button type="button" onClick={() => { setPage(1); setQ(''); }} className="magic-pill magic-pill-primary cursor-pointer">
              Search: {q.trim()} <BiX />
            </button>
          ) : null}
          {category ? (
            <button type="button" onClick={() => { setPage(1); setCategory(''); }} className="magic-pill magic-pill-primary cursor-pointer">
              Category: {category} <BiX />
            </button>
          ) : null}
          {brand ? (
            <button type="button" onClick={() => { setPage(1); setBrand(''); }} className="magic-pill magic-pill-primary cursor-pointer">
              Brand: {brand} <BiX />
            </button>
          ) : null}
          {minPrice !== '' ? (
            <button type="button" onClick={() => { setPage(1); setMinPrice(''); }} className="magic-pill magic-pill-secondary cursor-pointer">
              Min: ৳{minPrice} <BiX />
            </button>
          ) : null}
          {maxPrice !== '' ? (
            <button type="button" onClick={() => { setPage(1); setMaxPrice(''); }} className="magic-pill magic-pill-secondary cursor-pointer">
              Max: ৳{maxPrice} <BiX />
            </button>
          ) : null}
          {featured ? (
            <button type="button" onClick={() => { setPage(1); setFeatured(false); }} className="magic-pill magic-pill-secondary cursor-pointer">
              Featured <BiX />
            </button>
          ) : null}
          {inStock ? (
            <button type="button" onClick={() => { setPage(1); setInStock(false); }} className="magic-pill magic-pill-secondary cursor-pointer">
              In Stock <BiX />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="w-full grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden'} lg:block`}>{FilterPanel}</div>

        <div className="space-y-6 min-w-0">
          {error ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div>
          ) : null}

          {loading ? (
            <div className="py-16 flex flex-col items-center gap-3 text-sm text-[var(--fg-muted)]">
              <span className="loader loader-md" />
              <span>Loading products...</span>
            </div>
          ) : items.length === 0 ? (
            <div className="magic-card p-12 text-center space-y-3">
              <p className="text-base font-medium text-[var(--fg)]">No products matched your filters.</p>
              <p className="text-sm text-[var(--fg-muted)]">Try clearing some filters or searching for another keyword.</p>
              {activeFiltersCount > 0 ? (
                <button type="button" onClick={resetFilters} className="magic-btn-primary cursor-pointer">
                  Reset Filters
                </button>
              ) : null}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 xl:grid-cols-5 gap-4">
              {items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}

          {meta.totalPages > 1 ? (
            <div className="magic-card px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-[var(--fg-muted)]">
                Page <span className="font-semibold text-[var(--fg)]">{meta.page}</span> of{' '}
                <span className="font-semibold text-[var(--fg)]">{meta.totalPages}</span> ({meta.total} total items)
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={!meta.hasPrev}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                {buildPageNumbers().map((num, idx) =>
                  num === '...' ? (
                    <span key={`el-${idx}`} className="px-2 text-xs text-[var(--fg-subtle)]">…</span>
                  ) : (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPage(num)}
                      className={`py-1.5 px-3 text-xs rounded-md cursor-pointer ${
                        num === meta.page ? 'magic-btn-primary' : 'magic-btn-secondary'
                      }`}
                    >
                      {num}
                    </button>
                  )
                )}
                <button
                  type="button"
                  disabled={!meta.hasNext}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
