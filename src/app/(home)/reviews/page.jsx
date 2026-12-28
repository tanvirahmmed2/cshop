'use client';
import { useEffect, useState } from 'react';
import ReviewCard from '@/components/home/cards/Review';

export default function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/reviews').then((r) => r.json()).then((j) => j?.ok && setReviews(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Customer Reviews</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : reviews.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No reviews published yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
        </div>
      )}
    </div>
  );
}
