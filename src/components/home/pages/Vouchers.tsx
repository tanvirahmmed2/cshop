import Link from 'next/link';

export default function Vouchers({ vouchers = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[var(--fg)]">Active Vouchers</h2>
        <Link href="/vouchers" className="text-sm text-[var(--primary)] hover:underline">All vouchers</Link>
      </div>
      {vouchers.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Check back soon for promotional vouchers.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {vouchers.map((v) => (
            <div key={v.id} className="magic-card p-4 flex items-center justify-between gap-3 border-dashed">
              <div className="space-y-1 min-w-0">
                <p className="font-semibold text-sm truncate">{v.title}</p>
                <p className="text-xs text-[var(--fg-muted)]">
                  {v.discount_type === 'percentage' ? `${v.discount_value}% off` : v.discount_type === 'fixed' ? `৳${v.discount_value} off` : 'Free shipping'}
                </p>
              </div>
              <span className="magic-pill magic-pill-primary font-mono text-xs">{v.code}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
