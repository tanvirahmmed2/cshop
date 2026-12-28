import Link from 'next/link';
import NoticesForm from '@/components/admin/panel/forms/Notices';

export default function NewNoticesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Notice</h1>
        <Link href="/admin/notices" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <NoticesForm />
      </div>
    </div>
  );
}

