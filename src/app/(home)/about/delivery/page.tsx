'use client';
import { useEffect, useState } from 'react';
export default function AboutDeliveryPage() {
  const [page, setPage] = useState(null);
  useEffect(() => { fetch('/api/home/cms?slug=about-delivery').then((r) => r.json()).then((j) => j?.ok && setPage(j.data)).catch(() => {}); }, []);
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-4">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">{page?.title || 'Delivery Policy'}</h1>
      <div className="magic-card p-6 text-sm text-[var(--fg-muted)] whitespace-pre-line">{page?.content || 'Loading...'}</div>
    </div>
  );
}
