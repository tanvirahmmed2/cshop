import Link from 'next/link';
import { BiCategory } from 'react-icons/bi';
import { stripHtml } from '@/components/ui/RichTextContent';

export default function CategoryCard({ category, subCount = 0, compact = false }) {
  if (!category) return null;

  return (
    <Link
      href={`/category/${category.slug}`}
      className="group flex flex-col overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors"
    >
      <div
        className={`w-full overflow-hidden border-b border-[var(--border)] bg-[var(--bg)] flex items-center justify-center ${
          compact ? 'aspect-square' : 'aspect-[4/3]'
        }`}
      >
        {category.image_url ? (
          <img
            src={category.image_url}
            alt={category.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <BiCategory className="text-3xl text-[var(--fg-subtle)] group-hover:text-[var(--primary)] transition-colors" />
        )}
      </div>

      <div className={compact ? 'p-2.5 text-center' : 'p-3.5 space-y-1 flex-1 flex flex-col justify-between'}>
        <div className="space-y-1 min-w-0">
          <h3 className="text-sm font-medium text-[var(--fg)] truncate group-hover:text-[var(--primary)] transition-colors">
            {category.name}
          </h3>
          {!compact && category.description ? (
            <p className="text-xs text-[var(--fg-muted)] line-clamp-2">{stripHtml(category.description)}</p>
          ) : null}
        </div>
        {!compact && subCount > 0 ? (
          <p className="pt-1 text-xs text-[var(--fg-subtle)]">
            {subCount} {subCount === 1 ? 'subcategory' : 'subcategories'}
          </p>
        ) : null}
      </div>
    </Link>
  );
}
