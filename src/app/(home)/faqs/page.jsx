'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function FaqsPage() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/faqs').then((r) => r.json()).then((j) => j?.ok && setFaqs(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Frequently Asked Questions</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : faqs.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No FAQs published yet.</p>
      ) : (
        <div className="space-y-3">
          {faqs.map((f) => (
            <div key={f.id} className="magic-card p-5 space-y-1.5">
              <Link href={`/faqs/${f.slug}`} className="font-semibold text-[var(--fg)] hover:text-[var(--primary)]">{f.question}</Link>
              <p className="text-sm text-[var(--fg-muted)]">{f.answer}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
