'use client';
import { Suspense, use, useEffect, useState } from 'react';

function BranchDetailInner({ params }) {
  const { slug } = use(params) as { slug: string };
  const [branch, setBranch] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch(`/api/home/branches/${encodeURIComponent(slug)}`).then((r) => r.json()).then((j) => j?.ok && setBranch(j.data)).finally(() => setLoading(false));
  }, [slug]);
  if (loading) return <div className="py-12 text-center"><span className="loader loader-sm" /></div>;
  if (!branch) return <p className="text-sm text-[var(--fg-muted)]">Branch not found.</p>;
  return (
    <div className="magic-card p-6 space-y-2">
      <span className="magic-pill magic-pill-primary">{branch.code}</span>
      <h1 className="text-2xl font-semibold">{branch.name}</h1>
      <p className="text-sm text-[var(--fg-muted)]">{branch.address_line_1 || ''} {branch.city || ''}</p>
      {branch.phone ? <p className="text-sm">Phone: {branch.phone}</p> : null}
      {branch.email ? <p className="text-sm">Email: {branch.email}</p> : null}
    </div>
  );
}

export default function BranchDetailPage({ params }) {
  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8">
      <Suspense fallback={<div className="py-12 text-center"><span className="loader loader-sm" /></div>}>
        <BranchDetailInner params={params} />
      </Suspense>
    </div>
  );
}
