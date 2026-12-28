import Link from 'next/link';
import TicketsForm from '@/components/manager/panel/forms/Tickets';

export default function NewTicketsPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Ticket</h1>
        <Link href="/manager/tickets" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <TicketsForm />
      </div>
    </div>
  );
}

