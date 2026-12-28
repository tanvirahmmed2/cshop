'use client';
import { useEffect, useState } from 'react';

export default function BrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/brands').then((r) => r.json()).then((j) => j?.ok && setBrands(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Brands</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : brands.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No brands published yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {brands.map((b) => (
            <div key={b.id} className="magic-card p-5 space-y-2">
              {b.logo_url ? <img src={b.logo_url} alt={b.name} className="h-10 object-contain" /> : null}
              <h2 className="font-semibold text-[var(--fg)]">{b.name}</h2>
              {b.description ? <p className="text-xs text-[var(--fg-muted)] line-clamp-2">{b.description}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
