'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function UserWishlistPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/user/wishlist');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) setRows(j.data || []);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(id) {
    await fetch(`/api/user/wishlist?id=${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">My Wishlist</h1><Link href="/products" className="magic-btn-secondary">Browse Products</Link></div>
      {loading ? <div className="py-10 text-center"><span className="loader loader-sm" /></div> : rows.length === 0 ? (
        <div className="magic-card p-10 text-center text-[var(--fg-muted)]">Your wishlist is empty.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {rows.map((w) => (
            <div key={w.id} className="magic-card overflow-hidden flex flex-col">
              {w.image_url ? <img src={w.image_url} alt={w.product_name} className="h-44 w-full object-cover" /> : <div className="h-44 w-full bg-[var(--surface-muted)] flex items-center justify-center text-xs text-[var(--fg-subtle)]">No image</div>}
              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <Link href={`/products/${w.product_slug}`} className="font-semibold hover:text-[var(--primary)]">{w.product_name}</Link>
                  <p className="text-sm font-bold text-[var(--primary)] mt-1">৳{Number(w.price || 0).toFixed(2)}</p>
                </div>
                <button type="button" onClick={() => remove(w.id)} className="text-xs text-rose-700 hover:underline self-start cursor-pointer">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
