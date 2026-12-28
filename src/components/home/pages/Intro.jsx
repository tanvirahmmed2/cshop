import Link from 'next/link';
import { SITE_DESCRIPTION, SITE_NAME } from '@/lib/database/secret';

export default function Intro() {
  return (
    <section className="magic-grid-bg border-b border-[var(--border)] bg-[var(--bg-subtle)]">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-16 md:py-24 flex flex-col items-start gap-5">
        <span className="magic-pill magic-pill-primary">Online + Multi-Branch Stores</span>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-[var(--fg)] max-w-2xl">
          Shop Everything You Need at <span className="text-[var(--primary)]">{SITE_NAME}</span>
        </h1>
        <p className="text-base md:text-lg text-[var(--fg-muted)] max-w-xl">{SITE_DESCRIPTION}</p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link href="/items" className="magic-btn-primary px-6 py-2.5">Browse Products</Link>
          <Link href="/branches" className="magic-btn-secondary px-6 py-2.5">Find a Branch</Link>
        </div>
      </div>
    </section>
  );
}
