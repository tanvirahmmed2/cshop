import Link from 'next/link';
import ModuleForm from '@/components/admin/panel/forms/Module';

export default function NewModulePage() {
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">New Panel Module</h1>
        <Link href="/admin/modules" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6">
        <ModuleForm />
      </div>
    </div>
  );
}
