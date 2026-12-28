import { redirect } from 'next/navigation';
import { getManagerSession } from '@/lib/middlewares/manager';
import { ManagerContextProvider } from '@/components/manager/Context';
import ManagerNavbar from '@/components/manager/panel/bars/Navbar';
import ManagerSidebar from '@/components/manager/panel/bars/Sidebar';

export const metadata = { title: 'Manager Panel' };
export const instant = false;

export default async function ManagerLayout({ children }) {
  const manager = await getManagerSession();
  if (!manager) redirect('/control-auth/manager/signin');

  return (
    <ManagerContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)]">
        <ManagerSidebar modules={manager.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col">
          <ManagerNavbar manager={manager} />
          <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
        </div>
      </div>
    </ManagerContextProvider>
  );
}
