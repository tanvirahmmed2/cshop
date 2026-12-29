import Link from 'next/link';

export default function ItemCard({ item }) {
  if (!item) return null;
  const price = Number(item.price || item.selling_price || 0);
  const compareAt = item.compare_at_price ? Number(item.compare_at_price) : null;

  return (
    <Link
      href={`/products/${item.slug}`}
      className="magic-card group flex flex-col overflow-hidden hover:border-[var(--primary-border)]"
    >
      <div className="aspect-square w-full bg-[var(--surface-muted)] flex items-center justify-center overflow-hidden">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="text-xs text-[var(--fg-subtle)]">No image</span>
        )}
      </div>
      <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
        <div>
          {item.category_name ? (
            <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">{item.category_name}</p>
          ) : null}
          <h3 className="text-sm font-medium text-[var(--fg)] line-clamp-2 group-hover:text-[var(--primary)]">
            {item.name}
          </h3>
        </div>
        <div className="flex items-baseline gap-2 pt-1">
          <span className="text-base font-semibold text-[var(--primary)]">৳{price.toLocaleString()}</span>
          {compareAt && compareAt > price ? (
            <span className="text-xs text-[var(--fg-subtle)] line-through">৳{compareAt.toLocaleString()}</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
