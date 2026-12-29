export default function ReviewCard({ review }) {
  if (!review) return null;
  const rating = Math.max(1, Math.min(5, Number(review.rating || 5)));

  return (
    <div className="magic-card p-4 space-y-2">
      <div className="flex items-center justify-between">
        <p className="font-medium text-sm text-[var(--fg)]">{review.reviewer_name || 'Customer'}</p>
        <span className="text-amber-500 text-xs">{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span>
      </div>
      {review.title ? <p className="text-sm font-semibold text-[var(--fg)]">{review.title}</p> : null}
      <p className="text-xs text-[var(--fg-muted)] line-clamp-4">{review.comment}</p>
      {review.product_name ? (
        <p className="text-[11px] text-[var(--fg-subtle)] pt-1">Product: {review.product_name}</p>
      ) : null}
    </div>
  );
}
