import Link from 'next/link';
import AdminSigninForm from '@/components/admin/auth/forms/Signin';
import { SITE_NAME } from '@/lib/database/secret';

export default function AdminSigninPage() {
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 space-y-6">
      <div className="space-y-1">
        <span className="magic-pill magic-pill-primary">{SITE_NAME} Admin</span>
        <h1 className="text-2xl font-semibold text-[var(--fg)] pt-2">Admin Sign In</h1>
        <p className="text-sm text-[var(--fg-muted)]">Manage branches, catalog, finance, and system security.</p>
      </div>
      <AdminSigninForm />
      <div className="text-xs text-right text-[var(--fg-muted)]">
        <Link href="/admin-auth/recovery" className="hover:text-[var(--primary)]">Forgot password?</Link>
      </div>
    </div>
  );
}
