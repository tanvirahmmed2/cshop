import Link from 'next/link';
import SuppliersForm from '@/components/admin/panel/forms/Suppliers';

export default function NewSuppliersPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Supplier</h1>
        <Link href="/admin/suppliers" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <SuppliersForm />
      </div>
    </div>
  );
}

