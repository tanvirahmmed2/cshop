import Link from 'next/link';
import NotesForm from '@/components/staff/panel/forms/Notes';

export default function NewNotesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Note</h1>
        <Link href="/staff/notes" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <NotesForm />
      </div>
    </div>
  );
}

