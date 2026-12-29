import Link from 'next/link';
import UserSignupForm from '@/components/user/auth/bars/Signup';
import { SITE_NAME } from '@/lib/database/secret';

export default function UserSignupPage() {
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <span className="magic-pill magic-pill-secondary">{SITE_NAME}</span>
          <h1 className="text-2xl font-semibold text-[var(--fg)] pt-2">Create Account</h1>
          <p className="text-sm text-[var(--fg-muted)]">Join to save wishlists, track orders, and claim vouchers.</p>
        </div>
        <UserSignupForm />
        <p className="text-xs text-center text-[var(--fg-muted)]">
          Already have an account? <Link href="/user-auth/signin" className="text-[var(--primary)] hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
