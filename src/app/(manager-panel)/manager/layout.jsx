import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getManagerSession } from '@/lib/middlewares/manager';
import { ManagerContextProvider } from '@/components/manager/Context';
import ManagerNavbar from '@/components/manager/panel/bars/Navbar';
import ManagerSidebar from '@/components/manager/panel/bars/Sidebar';

export const metadata = {
  title: 'Manager Panel',
  description: 'Monihari branch manager panel for managing branch orders, POS sales, staff, expenses, and reports.',
};
export const instant = false;

async function ManagerAuthGate({ children }) {
  const manager = await getManagerSession();
  if (!manager) redirect('/control-auth/manager/signin');

  return (
    <ManagerContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)] w-full">
        <ManagerSidebar modules={manager.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col lg:pl-64">
          <ManagerNavbar manager={manager} modules={manager.allowedModules || []} />
          <main className="flex-1 p-4 lg:p-6 w-full">{children}</main>
        </div>
      </div>
    </ManagerContextProvider>
  );
}

export default function ManagerLayout({ children }) {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-subtle)]"><span className="loader loader-md" /></div>}>
      <ManagerAuthGate>{children}</ManagerAuthGate>
    </Suspense>
  );
}
