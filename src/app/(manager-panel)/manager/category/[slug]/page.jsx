'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerCategoryInner({ params }) {
    const { slug } = use(params);
    const [cat, setCat] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/category/${slug}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setCat(j.data);
            else
                setError(j?.error || 'Category not found.');
        }).catch(() => setError('Failed to load category.'));
    }, [slug]);
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!cat)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-[var(--fg)]">{cat.name}</h1><p className="text-sm text-[var(--fg-muted)]">Slug: {cat.slug}</p></div>
        <Link href="/manager/category" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6 space-y-3 text-sm">
        {cat.image_url ? <img src={cat.image_url} alt={cat.name} className="h-28 w-28 rounded-lg object-cover border border-[var(--border)]"/> : null}
        <p><span className="text-[var(--fg-subtle)]">Parent: </span>{cat.parent_name || 'Root'}</p>
        <p><span className="text-[var(--fg-subtle)]">Status: </span>{cat.is_active ? 'Active' : 'Inactive'}</p>
        <p><span className="text-[var(--fg-subtle)]">Featured: </span>{cat.is_featured ? 'Yes' : 'No'}</p>
        <p className="pt-2 border-t border-[var(--border)]">{cat.description || 'No description.'}</p>
      </div>
    </div>);
}
export default function ManagerCategoryDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerCategoryInner params={params}/></Suspense>;
}
