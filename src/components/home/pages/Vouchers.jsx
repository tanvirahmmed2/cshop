import Link from 'next/link';
import VoucherCard from '@/components/home/cards/Voucher';

export default function Vouchers({ vouchers = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-[var(--fg)]">Active Vouchers</h2>
        <Link href="/vouchers" className="text-sm text-[var(--primary)] hover:underline">All vouchers</Link>
      </div>
      {vouchers.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Check back soon for promotional vouchers.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {vouchers.map((v) => (
            <VoucherCard key={v.id} voucher={v} />
          ))}
        </div>
      )}
    </section>
  );
}
