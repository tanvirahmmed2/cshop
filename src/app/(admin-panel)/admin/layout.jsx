import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/middlewares/admin';
import { AdminContextProvider } from '@/components/admin/Context';
import AdminNavbar from '@/components/admin/panel/bars/Navbar';
import AdminSidebar from '@/components/admin/panel/bars/Sidebar';

export const metadata = {
  title: 'Admin Panel',
  description: 'Monihari administration panel for managing branches, catalog, orders, finance, HR, and system settings.',
};
export const instant = false;

async function AdminAuthGate({ children }) {
  const admin = await getAdminSession();
  if (!admin) redirect('/admin-auth/signin');

  return (
    <AdminContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)] w-full">
        <AdminSidebar modules={admin.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col lg:pl-64">
          <AdminNavbar admin={admin} modules={admin.allowedModules || []} />
          <main className="flex-1 p-4 lg:p-6 w-full">{children}</main>
        </div>
      </div>
    </AdminContextProvider>
  );
}

export default function AdminLayout({ children }) {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-subtle)]"><span className="loader loader-md" /></div>}>
      <AdminAuthGate>{children}</AdminAuthGate>
    </Suspense>
  );
}
