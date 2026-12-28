import Link from 'next/link';
import InternalNoticeForm from '@/components/admin/panel/forms/InternalNotice';

export default function NewInternalNoticePage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Internal Notice</h1>
        <Link href="/admin/internal-notice" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <InternalNoticeForm />
      </div>
    </div>
  );
}

