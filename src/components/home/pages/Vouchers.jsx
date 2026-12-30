'use client';

import Link from 'next/link';
import VoucherCard from '@/components/home/cards/Voucher';
import AutoSlider from '@/components/home/AutoSlider';

export default function Vouchers({ vouchers = [] }) {
  const list = vouchers.slice(0, 10);

  return (
    <section className="w-full px-4 lg:px-8 py-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-medium text-[var(--fg)]">Active Vouchers</h2>
        <Link href="/vouchers" className="text-sm text-[var(--primary)] hover:underline">All vouchers</Link>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Check back soon for promotional vouchers.</p>
      ) : (
        <AutoSlider
          intervalMs={4200}
          itemClassName="w-[280px] lg:w-[300px] shrink-0 snap-start"
          gridClassName="grid grid-cols-1 sm:grid-cols-2 gap-3"
          ariaLabel="Active vouchers slider"
        >
          {list.map((v) => (
            <VoucherCard key={v.id} voucher={v} />
          ))}
        </AutoSlider>
      )}
    </section>
  );
}
