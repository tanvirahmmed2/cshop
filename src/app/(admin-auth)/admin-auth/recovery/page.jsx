import Link from 'next/link';
import AdminRecoveryForm from '@/components/admin/auth/forms/Recovery';

export const instant = false;

export default async function AdminRecoveryPage({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Admin Password Recovery</h1>
        <p className="text-sm text-[var(--fg-muted)]">Request a reset link or enter your reset token.</p>
      </div>
      <AdminRecoveryForm initialToken={sp?.token || ''} />
      <div className="text-xs text-right text-[var(--fg-muted)]">
        <Link href="/admin-auth/signin" className="hover:text-[var(--primary)]">Back to sign in</Link>
      </div>
    </div>
  );
}
