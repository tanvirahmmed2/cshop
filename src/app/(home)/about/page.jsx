'use client';
import Link from 'next/link';
export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-3xl font-bold text-[var(--fg)]">About Monihari</h1>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/about/identity" className="magic-card p-6 hover:border-[var(--primary-border)] space-y-1">
          <h2 className="font-semibold text-lg">Our Identity</h2>
          <p className="text-sm text-[var(--fg-muted)]">Who we are and what we stand for.</p>
        </Link>
        <Link href="/about/mission" className="magic-card p-6 hover:border-[var(--primary-border)] space-y-1">
          <h2 className="font-semibold text-lg">Our Mission</h2>
          <p className="text-sm text-[var(--fg-muted)]">Fast, reliable online and offline shopping.</p>
        </Link>
        <Link href="/about/delivery" className="magic-card p-6 hover:border-[var(--primary-border)] space-y-1">
          <h2 className="font-semibold text-lg">Delivery System</h2>
          <p className="text-sm text-[var(--fg-muted)]">How we fulfill and ship your orders.</p>
        </Link>
      </div>
    </div>
  );
}
