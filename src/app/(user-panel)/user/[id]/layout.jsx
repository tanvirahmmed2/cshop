import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/middlewares/user';
import UserSidebar from '@/components/user/panel/bars/Sidebar';
import UserFooter from '@/components/user/panel/bars/Footer';

export const metadata = {
  title: 'My Account',
  description: 'Manage your Monihari orders, payments, reviews, wishlist, support tickets, and account settings.',
};
export const instant = false;

async function UserAuthGate({ children, params }) {
  const { id } = await params;
  const user = await getUserSession();
  if (!user) redirect('/user-auth/signin');
  if (user.is_verified === false) {
    redirect(`/verify${user.email ? `?email=${encodeURIComponent(user.email)}` : ''}`);
  }
  if (user.id !== id) redirect(`/user/${user.id}`);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-subtle)] text-[var(--fg)] w-full">
      <UserSidebar user={user} />
      <div className="flex-1 min-w-0 flex flex-col md:pl-64">
        <main className="flex-1 p-4 lg:p-6 w-full">{children}</main>
        <UserFooter />
      </div>
    </div>
  );
}

export default function UserPanelLayout({ children, params }) {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-subtle)]"><span className="loader loader-md" /></div>}>
      <UserAuthGate params={params}>{children}</UserAuthGate>
    </Suspense>
  );
}
