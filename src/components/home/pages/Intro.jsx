import Link from 'next/link';
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/database/secret';

export default function Intro() {
  return (
    <section className="w-full border-b border-[var(--border)] bg-[var(--bg)]">
      <div className="w-full px-4 lg:px-8 py-12 md:py-16 flex flex-col items-start gap-4">
        <span className="rounded border border-[var(--border)] px-2.5 py-0.5 text-xs text-[var(--fg-muted)]">
          Online + Multi-Branch Stores
        </span>
        <h1 className="text-3xl md:text-5xl font-medium tracking-tight text-[var(--fg)] max-w-3xl">
          Shop Everything You Need at <span className="text-[var(--primary)]">{SITE_NAME}</span>
        </h1>
        <p className="text-sm md:text-base text-[var(--fg-muted)] max-w-2xl">
          {SITE_DESCRIPTION}
        </p>
        <div className="flex flex-wrap gap-2.5 pt-1">
          <Link href="/products" className="magic-btn-primary text-sm">Browse Products</Link>
          <Link href="/category" className="magic-btn-secondary text-sm">Shop Categories</Link>
          <Link href="/vouchers" className="magic-btn-secondary text-sm">View Vouchers</Link>
        </div>
      </div>
    </section>
  );
}
