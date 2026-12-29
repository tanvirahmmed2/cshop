'use client';
import { Suspense, use, useEffect, useState } from 'react';

function HelpDetailInner({ params }) {
  const { slug } = use(params) as { slug: string };
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(`/api/home/helps/${encodeURIComponent(slug)}`).then((r) => r.json()).then((j) => j?.ok && setArticle(j.data)).finally(() => setLoading(false));
  }, [slug]);
  if (loading) return <div className="py-12 text-center"><span className="loader loader-sm" /></div>;
  if (!article) return <p className="text-sm text-[var(--fg-muted)]">Help article not found.</p>;
  return (
    <div className="magic-card p-6 space-y-3">
      <span className="magic-pill text-[10px]">{article.category}</span>
      <h1 className="text-2xl font-semibold">{article.title}</h1>
      <p className="text-sm text-[var(--fg-muted)] whitespace-pre-line">{article.content || article.summary}</p>
    </div>
  );
}

export default function HelpDetailPage({ params }) {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8">
      <Suspense fallback={<div className="py-12 text-center"><span className="loader loader-sm" /></div>}>
        <HelpDetailInner params={params} />
      </Suspense>
    </div>
  );
}
