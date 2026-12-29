import Link from 'next/link';
import StaffSigninForm from '@/components/staff/auth/forms/Signin';
import { SITE_NAME } from '@/lib/database/secret';

export default function StaffSigninPage() {
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <span className="magic-pill magic-pill-secondary">{SITE_NAME} Staff</span>
        <h1 className="text-2xl font-semibold text-[var(--fg)] pt-2">Staff Sign In</h1>
        <p className="text-sm text-[var(--fg-muted)]">POS billing, orders, stock lookup, and support.</p>
      </div>
      <StaffSigninForm />
      <div className="text-xs text-right text-[var(--fg-muted)]">
        <Link href="/control-auth/staff/recovery" className="hover:text-[var(--primary)]">Forgot password?</Link>
      </div>
    </div>
  );
}
