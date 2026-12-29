'use client';
import { Suspense, use, useEffect, useState } from 'react';
function FaqDetailInner({ params }) {
    const { slug } = use(params);
    const [faq, setFaq] = useState(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        fetch('/api/home/faqs').then((r) => r.json()).then((j) => {
            if (j?.ok)
                setFaq((j.data || []).find((f) => f.slug === slug) || null);
        }).finally(() => setLoading(false));
    }, [slug]);
    if (loading)
        return <div className="py-12 text-center"><span className="loader loader-sm"/></div>;
    if (!faq)
        return <p className="text-sm text-[var(--fg-muted)]">FAQ not found.</p>;
    return (<div className="magic-card p-6 space-y-3">
      <span className="text-[10px]">{faq.category}</span>
      <h1 className="text-2xl font-semibold">{faq.question}</h1>
      <p className="text-sm text-[var(--fg-muted)] whitespace-pre-line">{faq.answer}</p>
    </div>);
}
export default function FaqDetailPage({ params }) {
    return (<div className="w-full flex-1 px-4 lg:px-8 py-8">
      <Suspense fallback={<div className="py-12 text-center"><span className="loader loader-sm"/></div>}>
        <FaqDetailInner params={params}/>
      </Suspense>
    </div>);
}
