import Link from 'next/link';
import FormComponent from '@/components/admin/panel/forms/Branch';

export default function NewPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">New Branch</h1>
        <Link href="/admin/branches" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <FormComponent />
      </div>
    </div>
  );
}

