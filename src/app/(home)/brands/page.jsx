'use client';

import { useEffect, useState } from 'react';
import BrandCard from '@/components/home/cards/Brand';

export default function BrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/home/brands')
      .then((r) => r.json())
      .then((j) => j?.ok && setBrands(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-3">
        <h1 className="text-xl font-medium text-[var(--fg)]">Brands</h1>
        {!loading ? (
          <span className="text-xs text-[var(--fg-subtle)]">
            {brands.length} {brands.length === 1 ? 'brand' : 'brands'}
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="py-12 text-center"><span className="loader loader-sm" /></div>
      ) : brands.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No brands published yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {brands.map((b) => (
            <BrandCard key={b.id} brand={b} />
          ))}
        </div>
      )}
    </div>
  );
}
