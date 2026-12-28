import Link from 'next/link';
import FaqsForm from '@/components/admin/panel/forms/Faqs';

export default function NewFaqsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New FAQ</h1>
        <Link href="/admin/faqs" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <FaqsForm />
      </div>
    </div>
  );
}

