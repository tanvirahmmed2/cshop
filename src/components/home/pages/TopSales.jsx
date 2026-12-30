'use client';

import Link from 'next/link';
import ItemCard from '../cards/Item';
import AutoSlider from '../AutoSlider';

export default function TopSales({ items = [] }) {
  const list = items.slice(0, 10);

  return (
    <section className="w-full px-4 lg:px-8 py-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">Top Selling</h2>
        <Link href="/products?sort=featured" className="text-sm text-[var(--primary)] hover:underline">Explore</Link>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No sales data yet.</p>
      ) : (
        <AutoSlider
          intervalMs={4000}
          itemClassName="w-[250px] lg:w-[270px] xl:w-[285px] shrink-0 snap-start"
          gridClassName="grid grid-cols-2 gap-3"
          ariaLabel="Top selling products slider"
        >
          {list.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </AutoSlider>
      )}
    </section>
  );
}
