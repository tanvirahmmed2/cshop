import Link from 'next/link';
import HelpsForm from '@/components/admin/panel/forms/Helps';

export default function NewHelpsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Help Article</h1>
        <Link href="/admin/helps" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <HelpsForm />
      </div>
    </div>
  );
}

