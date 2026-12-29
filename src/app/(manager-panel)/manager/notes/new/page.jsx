import Link from 'next/link';
import NotesForm from '@/components/manager/panel/forms/Notes';

export default function NewNotesPage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="panel-title">New Note</h1>
        <Link href="/manager/notes" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-card">
        <NotesForm />
      </div>
    </div>
  );
}

