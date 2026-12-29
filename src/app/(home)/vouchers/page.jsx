'use client';

import { useEffect, useState } from 'react';
import VoucherCard from '@/components/home/cards/Voucher';

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/home/vouchers')
      .then((r) => r.json())
      .then((j) => j?.ok && setVouchers(j.data || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="w-full flex-1 px-4 lg:px-8 py-8 space-y-6">
      <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-3">
        <h1 className="text-xl font-medium text-[var(--fg)]">Active Vouchers</h1>
        {!loading ? (
          <span className="text-xs text-[var(--fg-subtle)]">
            {vouchers.length} {vouchers.length === 1 ? 'voucher' : 'vouchers'}
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="py-12 text-center"><span className="loader loader-sm" /></div>
      ) : vouchers.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No active vouchers right now.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {vouchers.map((v) => (
            <VoucherCard key={v.id} voucher={v} />
          ))}
        </div>
      )}
    </div>
  );
}
