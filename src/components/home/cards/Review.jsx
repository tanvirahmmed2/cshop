export default function ReviewCard({ review }) {
  if (!review) return null;
  const rating = Math.max(1, Math.min(5, Number(review.rating || 5)));

  return (
    <div className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--bg)] p-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-[var(--fg)] truncate">{review.reviewer_name || 'Customer'}</p>
          <span className="shrink-0 text-xs text-[var(--primary)]" aria-label={`${rating} out of 5 stars`}>
            {'★'.repeat(rating)}{'☆'.repeat(5 - rating)}
          </span>
        </div>
        {review.title ? <p className="text-sm font-medium text-[var(--fg)] line-clamp-1">{review.title}</p> : null}
        <p className="text-xs leading-relaxed text-[var(--fg-muted)] line-clamp-4">{review.comment}</p>
      </div>

      {review.product_name ? (
        <p className="border-t border-[var(--border)] pt-2 text-xs text-[var(--fg-subtle)] truncate">
          {review.product_name}
        </p>
      ) : null}
    </div>
  );
}
