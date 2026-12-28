'use client';
import { useEffect, useState } from 'react';

export default function PartnersPage() {
  const [partners, setPartners] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/partners').then((r) => r.json()).then((j) => j?.ok && setPartners(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Our Partners</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : partners.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No partners listed yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {partners.map((p) => (
            <div key={p.id} className="magic-card p-5 space-y-1.5">
              <span className="magic-pill magic-pill-secondary text-[10px] capitalize">{p.partner_type}</span>
              <h2 className="font-semibold text-[var(--fg)]">{p.name}</h2>
              {p.description ? <p className="text-xs text-[var(--fg-muted)]">{p.description}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
