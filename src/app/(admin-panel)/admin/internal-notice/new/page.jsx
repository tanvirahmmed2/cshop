import Link from 'next/link';
import InternalNoticeForm from '@/components/admin/panel/forms/InternalNotice';

export default function NewInternalNoticePage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Internal Notice</h1>
        <Link href="/admin/internal-notice" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <InternalNoticeForm />
      </div>
    </div>
  );
}

