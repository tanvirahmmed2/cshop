'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function HelpPage() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/helps').then((r) => r.json()).then((j) => j?.ok && setArticles(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Help Center</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : articles.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No help articles published yet.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {articles.map((a) => (
            <Link key={a.id} href={`/help/${a.slug}`} className="magic-card p-5 space-y-1.5 hover:border-[var(--primary-border)]">
              <span className="magic-pill text-[10px]">{a.category}</span>
              <h2 className="font-semibold text-[var(--fg)]">{a.title}</h2>
              {a.summary ? <p className="text-xs text-[var(--fg-muted)]">{a.summary}</p> : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
