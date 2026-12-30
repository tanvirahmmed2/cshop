'use client';

import Link from 'next/link';
import BrandCard from '@/components/home/cards/Brand';
import AutoSlider from '@/components/home/AutoSlider';

export default function Brands({ brands = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">Shop by Brand</h2>
        <Link href="/brands" className="text-sm text-[var(--primary)] hover:underline">View all</Link>
      </div>
      {brands.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Brands will appear here once added in the admin panel.</p>
      ) : (
        <AutoSlider
          always
          intervalMs={3200}
          itemClassName="w-[180px] sm:w-[210px] shrink-0 snap-start"
          ariaLabel="Shop by brand slider"
        >
          {brands.map((brand) => (
            <BrandCard key={brand.id} brand={brand} />
          ))}
        </AutoSlider>
      )}
    </section>
  );
}
