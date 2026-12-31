import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/middlewares/admin';

export const metadata = {
  title: 'Admin Auth',
  description: 'Secure administrator authentication portal for Monihari.',
};
export const instant = false;

async function AdminGuestGate({ children }) {
  const admin = await getAdminSession();
  if (admin) redirect('/admin');

  return (
    <div className="min-h-screen magic-grid-bg bg-[var(--bg-subtle)] flex items-center justify-center p-4">
      {children}
    </div>
  );
}

export default function AdminAuthLayout({ children }) {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-subtle)]"><span className="loader loader-md" /></div>}>
      <AdminGuestGate>{children}</AdminGuestGate>
    </Suspense>
  );
}
