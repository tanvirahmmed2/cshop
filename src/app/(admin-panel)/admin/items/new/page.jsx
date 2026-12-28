import Link from 'next/link';
import ItemsForm from '@/components/admin/panel/forms/Items';

export default function NewItemsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Product</h1>
        <Link href="/admin/items" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <ItemsForm />
      </div>
    </div>
  );
}

