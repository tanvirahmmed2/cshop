import Link from 'next/link';
import UserRecoveryForm from '@/components/user/auth/bars/Recovery';

export const instant = false;

export default async function UserRecoveryPage({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Reset Password</h1>
          <p className="text-sm text-[var(--fg-muted)]">Request a reset link or enter your reset token.</p>
        </div>
        <UserRecoveryForm initialToken={sp?.token || ''} />
        <div className="text-xs text-right text-[var(--fg-muted)]">
          <Link href="/user-auth/signin" className="hover:text-[var(--primary)]">Back to sign in</Link>
        </div>
      </div>
    </div>
  );
}
