'use client';
import { useEffect, useState } from 'react';

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    fetch('/api/home/vouchers').then((r) => r.json()).then((j) => j?.ok && setVouchers(j.data || [])).finally(() => setLoading(false));
  }, []);
  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 space-y-6">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Active Vouchers</h1>
      {loading ? <div className="py-12 text-center"><span className="loader loader-sm" /></div> : vouchers.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No active vouchers right now.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vouchers.map((v) => (
            <div key={v.id} className="magic-card p-5 border-dashed space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-[var(--fg)]">{v.title}</h2>
                <span className="magic-pill magic-pill-primary font-mono">{v.code}</span>
              </div>
              <p className="text-sm text-[var(--primary)] font-medium">
                {v.discount_type === 'percentage' ? `${v.discount_value}% Off` : v.discount_type === 'fixed' ? `৳${v.discount_value} Off` : 'Free Shipping'}
              </p>
              {v.min_order_amount ? <p className="text-xs text-[var(--fg-muted)]">Min order: ৳{Number(v.min_order_amount).toLocaleString()}</p> : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
