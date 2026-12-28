import Link from 'next/link';
import ReviewCard from '../cards/Review';

export default function Reviews({ reviews = [] }) {
  return (
    <section className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Customer Reviews</h2>
        <Link href="/reviews" className="text-sm text-[var(--primary)] hover:underline">All reviews</Link>
      </div>
      {reviews.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No customer reviews published yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
        </div>
      )}
    </section>
  );
}
