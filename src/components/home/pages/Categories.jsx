'use client';

import Link from 'next/link';
import CategoryCard from '@/components/home/cards/Category';
import AutoSlider from '@/components/home/AutoSlider';

export default function Categories({ categories = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">Shop by Category</h2>
        <Link href="/category" className="text-sm text-[var(--primary)] hover:underline">View all</Link>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Categories will appear here once added in the admin panel.</p>
      ) : (
        <AutoSlider
          always
          intervalMs={3000}
          itemClassName="w-[140px] sm:w-[160px] shrink-0 snap-start"
          ariaLabel="Shop by category slider"
        >
          {categories.map((cat) => (
            <CategoryCard key={cat.id} category={cat} compact />
          ))}
        </AutoSlider>
      )}
    </section>
  );
}
