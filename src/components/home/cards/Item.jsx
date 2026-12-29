import Link from 'next/link';
import { BiPackage } from 'react-icons/bi';

export default function ItemCard({ item }) {
  if (!item) return null;
  const price = Number(item.price || item.selling_price || 0);
  const compareAt = item.compare_at_price ? Number(item.compare_at_price) : null;
  const hasDiscount = Boolean(compareAt && compareAt > price && price >= 0);
  const discountPct = hasDiscount ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

  return (
    <Link
      href={`/products/${item.slug}`}
      className="group flex flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors"
    >
      <div className="relative aspect-square w-full overflow-hidden border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-center">
        {item.image_url ? (
          <img
            src={item.image_url}
            alt={item.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <BiPackage className="text-3xl text-[var(--fg-subtle)]" />
        )}
        {hasDiscount && discountPct > 0 ? (
          <span className="absolute left-2 top-2 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[11px] text-[var(--secondary)]">
            -{discountPct}%
          </span>
        ) : null}
      </div>

      <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
        <div className="space-y-0.5 min-w-0">
          {item.category_name ? (
            <p className="text-xs text-[var(--fg-subtle)] truncate">{item.category_name}</p>
          ) : null}
          <h3 className="text-sm font-medium text-[var(--fg)] line-clamp-2 group-hover:text-[var(--primary)] transition-colors">
            {item.name}
          </h3>
        </div>

        <div className="flex items-baseline gap-2 pt-0.5">
          <span className="text-sm font-medium text-[var(--primary)]">৳{price.toLocaleString()}</span>
          {hasDiscount ? (
            <span className="text-xs text-[var(--fg-subtle)] line-through">৳{compareAt.toLocaleString()}</span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
