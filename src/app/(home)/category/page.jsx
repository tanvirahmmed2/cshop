'use client';

import { useEffect, useMemo, useState } from 'react';
import CategoryCard from '@/components/home/cards/Category';

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/home/items/category')
      .then((r) => r.json())
      .then((j) => j?.ok && setCategories(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  const { activeCategories, subCountByParent } = useMemo(() => {
    const active = categories.filter((c) => c.is_active !== false);
    const counts = new Map();
    for (const cat of active) {
      if (cat.parent_id) {
        counts.set(cat.parent_id, (counts.get(cat.parent_id) || 0) + 1);
      }
    }
    return { activeCategories: active, subCountByParent: counts };
  }, [categories]);

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-3">
        <h1 className="text-xl font-medium text-[var(--fg)]">Categories</h1>
        {!loading ? (
          <span className="text-xs text-[var(--fg-subtle)]">
            {activeCategories.length} {activeCategories.length === 1 ? 'category' : 'categories'}
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="py-12 text-center"><span className="loader loader-sm" /></div>
      ) : activeCategories.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No categories published yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {activeCategories.map((c) => (
            <CategoryCard key={c.id} category={c} subCount={subCountByParent.get(c.id) || 0} />
          ))}
        </div>
      )}
    </div>
  );
}

