import Link from 'next/link';
import CategoryForm from '@/components/admin/panel/forms/Category';

export default function NewCategoryPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Category</h1>
        <Link href="/admin/category" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <CategoryForm />
      </div>
    </div>
  );
}

