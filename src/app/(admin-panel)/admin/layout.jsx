import { redirect } from 'next/navigation';
import { getAdminSession } from '@/lib/middlewares/admin';
import { AdminContextProvider } from '@/components/admin/Context';
import AdminNavbar from '@/components/admin/panel/bars/Navbar';
import AdminSidebar from '@/components/admin/panel/bars/Sidebar';

export const metadata = { title: 'Admin Panel' };
export const instant = false;

export default async function AdminLayout({ children }) {
  const admin = await getAdminSession();
  if (!admin) redirect('/admin-auth/signin');

  return (
    <AdminContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)]">
        <AdminSidebar modules={admin.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col">
          <AdminNavbar admin={admin} />
          <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
        </div>
      </div>
    </AdminContextProvider>
  );
}
