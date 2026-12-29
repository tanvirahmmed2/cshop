import Link from 'next/link';
import BrandsForm from '@/components/admin/panel/forms/Brands';

export default function NewBrandsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Brand</h1>
        <Link href="/admin/brands" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <BrandsForm />
      </div>
    </div>
  );
}

