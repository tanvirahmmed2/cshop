import Link from 'next/link';
import ItemCard from '../cards/Item';

export default function TopSales({ items = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[var(--fg)]">Top Selling</h2>
        <Link href="/products?sort=featured" className="text-sm text-[var(--primary)] hover:underline">Explore</Link>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">No sales data yet.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
          {items.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      )}
    </section>
  );
}
