import Link from 'next/link';
import UserRecoveryForm from '@/components/user/auth/bars/Recovery';

export const instant = false;

export default async function UserRecoveryPage({ searchParams }) {
  const sp = await searchParams;
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-7 space-y-5">
        <h1 className="text-xl font-medium text-[var(--fg)]">Reset password</h1>
        <UserRecoveryForm initialToken={sp?.token || ''} />
        <p className="text-xs text-center text-[var(--fg-muted)]">
          <Link href="/user-auth/signin" className="hover:text-[var(--primary)]">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
