import Link from 'next/link';
import { BiPurchaseTagAlt } from 'react-icons/bi';

export default function BrandCard({ brand }) {
  if (!brand) return null;

  const href = brand.slug ? `/products?brand=${encodeURIComponent(brand.slug)}` : '/products';

  return (
    <Link
      href={href}
      title={brand.name}
      aria-label={brand.name}
      className="group flex items-center justify-center overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--primary)] transition-colors aspect-[16/9] w-full p-4"
    >
      {brand.logo_url ? (
        <img
          src={brand.logo_url}
          alt={brand.name}
          className="max-h-full max-w-full object-contain transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <BiPurchaseTagAlt className="text-3xl text-[var(--fg-subtle)] group-hover:text-[var(--primary)] transition-colors" />
      )}
    </Link>
  );
}
