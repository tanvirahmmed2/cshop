import Link from 'next/link';
import CategoryCard from '@/components/home/cards/Category';

export default function Categories({ categories = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-[var(--fg)]">Shop by Category</h2>
        <Link href="/category" className="text-sm text-[var(--primary)] hover:underline">View all</Link>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Categories will appear here once added in the admin panel.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
          {categories.slice(0, 16).map((cat) => (
            <CategoryCard key={cat.id} category={cat} compact />
          ))}
        </div>
      )}
    </section>
  );
}
