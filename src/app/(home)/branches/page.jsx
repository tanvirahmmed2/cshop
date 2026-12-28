'use client';
import { useEffect, useState } from 'react';

export default function BranchesPage() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/branches').then((r) => r.json()).then((j) => j?.ok && setBranches(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold">Our Branches</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {branches.map((b) => (
            <div key={b.id} className="magic-card p-5 space-y-1">
              <span className="magic-pill magic-pill-primary text-[10px]">{b.code}</span>
              <h2 className="font-semibold text-lg pt-1">{b.name}</h2>
              <p className="text-sm text-[var(--fg-muted)]">{b.address_line_1 || b.city || ''}</p>
              {b.phone ? <p className="text-xs">{b.phone}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

