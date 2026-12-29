import Link from 'next/link';
import UserSigninForm from '@/components/user/auth/bars/Signin';
import { SITE_NAME } from '@/lib/database/secret';

export default function UserSigninPage() {
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <span className="magic-pill magic-pill-primary">{SITE_NAME}</span>
          <h1 className="text-2xl font-semibold text-[var(--fg)] pt-2">Customer Sign In</h1>
          <p className="text-sm text-[var(--fg-muted)]">Track your orders, reviews, and wishlist.</p>
        </div>
        <UserSigninForm />
        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <Link href="/user-auth/recovery" className="hover:text-[var(--primary)]">Forgot password?</Link>
          <Link href="/user-auth/signup" className="hover:text-[var(--primary)]">Create account</Link>
        </div>
      </div>
    </div>
  );
}
