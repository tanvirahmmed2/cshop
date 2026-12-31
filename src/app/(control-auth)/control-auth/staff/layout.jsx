import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getStaffSession } from '@/lib/middlewares/staff';

export const metadata = {
  title: 'Staff Access',
  description: 'Staff authentication portal for Monihari branch operations.',
};
export const instant = false;

async function StaffGuestGate({ children }) {
  const staff = await getStaffSession();
  if (staff) redirect('/staff');
  return children;
}

export default function Layout({ children }) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center p-8"><span className="loader loader-md" /></div>}>
      <StaffGuestGate>{children}</StaffGuestGate>
    </Suspense>
  );
}
