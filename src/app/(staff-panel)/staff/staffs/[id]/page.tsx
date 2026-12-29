'use client';

import { Suspense, use } from 'react';
import Link from 'next/link';

function StaffMemberNoticeInner({ params }) {
  const { id } = use(params) as { id: string };
  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Staff Access Restricted</h1>
        <Link href="/staff/profile" className="magic-btn-secondary">Go to My Profile</Link>
      </div>
      <div className="magic-card p-6 text-sm text-[var(--fg-muted)]">
        Individual staff directory records (ID: <code>{id}</code>) are managed by Branch Managers and Administrators. Use your profile page to view your own details.
      </div>
    </div>
  );
}

export default function StaffMemberDetailPage({ params }) {
  return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm" /></div>}><StaffMemberNoticeInner params={params} /></Suspense>;
}
