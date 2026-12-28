import Link from 'next/link';
import StaffRecoveryForm from '@/components/staff/auth/forms/Recovery';

export const instant = false;

export default async function StaffRecoveryPage({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Staff Password Recovery</h1>
        <p className="text-sm text-[var(--fg-muted)]">Reset your staff account password.</p>
      </div>
      <StaffRecoveryForm initialToken={sp?.token || ''} />
      <div className="text-xs text-right text-[var(--fg-muted)]">
        <Link href="/control-auth/staff/signin" className="hover:text-[var(--primary)]">Back to sign in</Link>
      </div>
    </div>
  );
}
