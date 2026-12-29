import Link from 'next/link';
import IssuesForm from '@/components/admin/panel/forms/Issues';

export default function NewIssuesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Issue</h1>
        <Link href="/admin/issues" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <IssuesForm />
      </div>
    </div>
  );
}

