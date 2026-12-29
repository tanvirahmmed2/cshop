'use client';

import { useEffect, useState } from 'react';
import ReviewCard from '@/components/home/cards/Review';

export default function ReviewsPage() {
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ page: String(page), limit: '12' });
    if (rating) qs.set('rating', rating);
    fetch(`/api/home/reviews?${qs.toString()}`)
      .then((r) => r.json())
      .then((j) => {
        if (j?.ok) {
          setReviews(j.data || []);
          setMeta(j.meta || { page: 1, totalPages: 1, total: 0, hasPrev: false, hasNext: false });
        }
      })
      .finally(() => setLoading(false));
  }, [page, rating]);

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Customer Reviews</h1>
          <p className="text-sm text-[var(--fg-muted)]">{meta.total} verified review(s)</p>
        </div>
        <select value={rating} onChange={(e) => { setPage(1); setRating(e.target.value); }} className="input-style min-w-0 w-auto py-2 text-sm">
          <option value="">All Ratings</option>
          <option value="5">5 Stars</option>
          <option value="4">4 Stars</option>
          <option value="3">3 Stars</option>
          <option value="2">2 Stars</option>
          <option value="1">1 Star</option>
        </select>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No reviews published yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {reviews.map((r) => <ReviewCard key={r.id} review={r} />)}
        </div>
      )}

      {meta.totalPages > 1 ? (
        <div className="magic-card px-4 py-3 flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {meta.page} of {meta.totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={!meta.hasPrev} onClick={() => setPage((p) => Math.max(1, p - 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={!meta.hasNext} onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))} className="magic-btn-secondary py-1.5 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
