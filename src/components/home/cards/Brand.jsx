import Link from 'next/link';
import { BiPurchaseTagAlt } from 'react-icons/bi';
import { stripHtml } from '@/components/ui/RichTextContent';

export default function BrandCard({ brand }) {
  if (!brand) return null;

  const href = brand.slug ? `/products?brand=${encodeURIComponent(brand.slug)}` : '/products';

  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors"
    >
      <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-center p-4">
        {brand.logo_url ? (
          <img
            src={brand.logo_url}
            alt={brand.name}
            className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <BiPurchaseTagAlt className="text-3xl text-[var(--fg-subtle)] group-hover:text-[var(--primary)] transition-colors" />
        )}
      </div>

      <div className="p-3.5 space-y-1 flex-1 flex flex-col justify-between">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-[var(--fg)] truncate group-hover:text-[var(--primary)] transition-colors">
              {brand.name}
            </h3>
            {brand.is_featured ? (
              <span className="shrink-0 text-[11px] text-[var(--primary)]">Featured</span>
            ) : null}
          </div>
          {brand.description ? (
            <p className="text-xs text-[var(--fg-muted)] line-clamp-2">{stripHtml(brand.description)}</p>
          ) : null}
        </div>
        <p className="pt-1 text-xs text-[var(--fg-subtle)] group-hover:text-[var(--primary)] transition-colors">
          View products →
        </p>
      </div>
    </Link>
  );
}
