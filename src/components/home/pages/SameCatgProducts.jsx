'use client';

import Link from 'next/link';
import ItemCard from '../cards/Item';

export default function SameCatgProducts({ items = [], categoryName = '', categorySlug = '' }) {
  const available = (Array.isArray(items) ? items : [])
    .filter((item) => item && (item.available_stock === undefined || Number(item.available_stock) > 0))
    .slice(0, 6);

  if (available.length === 0) return null;

  return (
    <section className="w-full space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">
          {categoryName ? `More in ${categoryName}` : 'Same Category Products'}
        </h2>
        {categorySlug ? (
          <Link href={`/category/${categorySlug}`} className="text-sm text-[var(--primary)] hover:underline">
            View all
          </Link>
        ) : null}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3 md:gap-4">
        {available.map((item) => (
          <ItemCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
