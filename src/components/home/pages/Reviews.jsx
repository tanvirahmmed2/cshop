'use client';

import Link from 'next/link';
import ReviewCard from '../cards/Review';
import AutoSlider from '../AutoSlider';

export default function Reviews({ reviews = [] }) {
  const list = reviews.slice(0, 10);

  return (
    <section className="w-full px-4 lg:px-8 py-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">Customer Reviews</h2>
        <Link href="/reviews" className="text-sm text-[var(--primary)] hover:underline">All reviews</Link>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No customer reviews published yet.</p>
      ) : (
        <AutoSlider
          intervalMs={4400}
          itemClassName="w-[260px] lg:w-[280px] shrink-0 snap-start"
          gridClassName="grid grid-cols-1 sm:grid-cols-2 gap-3"
          ariaLabel="Customer reviews slider"
        >
          {list.map((r) => (
            <ReviewCard key={r.id} review={r} />
          ))}
        </AutoSlider>
      )}
    </section>
  );
}
