'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/items/category').then((r) => r.json()).then((j) => j?.ok && setCategories(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold">Categories</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {categories.map((c) => (
            <Link key={c.id} href={`/items/category/${c.slug}`} className="magic-card p-5 hover:border-[var(--primary-border)]">
              <h2 className="font-medium">{c.name}</h2>
              {c.description ? <p className="text-xs text-[var(--fg-muted)] mt-1">{c.description}</p> : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

