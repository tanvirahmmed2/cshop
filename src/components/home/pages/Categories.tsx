import Link from 'next/link';

export default function Categories({ categories = [] }) {
  return (
    <section className="w-full px-4 lg:px-8 py-10 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold text-[var(--fg)]">Shop by Category</h2>
        <Link href="/items/category" className="text-sm text-[var(--primary)] hover:underline">View all</Link>
      </div>
      {categories.length === 0 ? (
        <p className="text-sm text-[var(--fg-muted)]">Categories will appear here once added in the admin panel.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-3">
          {categories.slice(0, 16).map((cat) => (
            <Link key={cat.id} href={`/items/category/${cat.slug}`} className="magic-card p-4 text-center hover:border-[var(--primary-border)]">
              <p className="text-sm font-medium truncate">{cat.name}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
