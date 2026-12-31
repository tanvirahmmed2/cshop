import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getManagerSession } from '@/lib/middlewares/manager';

export const metadata = {
  title: 'Manager Access',
  description: 'Manager authentication portal for Monihari branch operations.',
};
export const instant = false;

async function ManagerGuestGate({ children }) {
  const manager = await getManagerSession();
  if (manager) redirect('/manager');
  return children;
}

export default function Layout({ children }) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center p-8"><span className="loader loader-md" /></div>}>
      <ManagerGuestGate>{children}</ManagerGuestGate>
    </Suspense>
  );
}
