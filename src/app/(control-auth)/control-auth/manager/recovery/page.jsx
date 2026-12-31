import Link from 'next/link';
import ManagerRecoveryForm from '@/components/manager/auth/forms/Recovery';

export const instant = false;

export default function ManagerRecoveryPage() {
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-medium text-[var(--fg)]">Manager Password Recovery</h1>
        <p className="text-sm text-[var(--fg-muted)]">Request a 6-digit OTP code to reset your password.</p>
      </div>
      <ManagerRecoveryForm />
      <div className="text-xs text-right text-[var(--fg-muted)]">
        <Link href="/control-auth/manager/signin" className="hover:text-[var(--primary)]">Back to sign in</Link>
      </div>
    </div>
  );
}
