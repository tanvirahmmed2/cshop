import Link from 'next/link';
import BrandsForm from '@/components/admin/panel/forms/Brands';

export default function NewBrandsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Brand</h1>
        <Link href="/admin/brands" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <BrandsForm />
      </div>
    </div>
  );
}

