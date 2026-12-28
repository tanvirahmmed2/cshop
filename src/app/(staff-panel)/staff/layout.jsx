import { redirect } from 'next/navigation';
import { getStaffSession } from '@/lib/middlewares/staff';
import { StaffContextProvider } from '@/components/staff/Context';
import StaffNavbar from '@/components/staff/panel/bars/Navbar';
import StaffSidebar from '@/components/staff/panel/bars/Sidebar';

export const metadata = { title: 'Staff Panel' };
export const instant = false;

export default async function StaffLayout({ children }) {
  const staff = await getStaffSession();
  if (!staff) redirect('/control-auth/staff/signin');

  return (
    <StaffContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)]">
        <StaffSidebar modules={staff.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col">
          <StaffNavbar staff={staff} />
          <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">{children}</main>
        </div>
      </div>
    </StaffContextProvider>
  );
}
