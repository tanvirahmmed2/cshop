import Link from 'next/link';
import SharesHoldersForm from '@/components/admin/panel/forms/SharesHolders';

export default function NewSharesHoldersPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Shareholder</h1>
        <Link href="/admin/shares-holders" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <SharesHoldersForm />
      </div>
    </div>
  );
}

