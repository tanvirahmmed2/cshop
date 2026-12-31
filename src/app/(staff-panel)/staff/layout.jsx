import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getStaffSession } from '@/lib/middlewares/staff';
import { StaffContextProvider } from '@/components/staff/Context';
import StaffNavbar from '@/components/staff/panel/bars/Navbar';
import StaffSidebar from '@/components/staff/panel/bars/Sidebar';

export const metadata = {
  title: 'Staff Panel',
  description: 'Monihari branch staff panel for POS billing, orders, customer support, and assigned branch tasks.',
};
export const instant = false;

async function StaffAuthGate({ children }) {
  const staff = await getStaffSession();
  if (!staff) redirect('/control-auth/staff/signin');

  return (
    <StaffContextProvider>
      <div className="min-h-screen flex bg-[var(--bg-subtle)] text-[var(--fg)] w-full">
        <StaffSidebar modules={staff.allowedModules || []} />
        <div className="flex-1 min-w-0 flex flex-col lg:pl-64">
          <StaffNavbar staff={staff} modules={staff.allowedModules || []} />
          <main className="flex-1 p-4 lg:p-6 w-full">{children}</main>
        </div>
      </div>
    </StaffContextProvider>
  );
}

export default function StaffLayout({ children }) {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-subtle)]"><span className="loader loader-md" /></div>}>
      <StaffAuthGate>{children}</StaffAuthGate>
    </Suspense>
  );
}
