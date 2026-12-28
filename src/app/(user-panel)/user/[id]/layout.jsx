import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/middlewares/user';
import UserSidebar from '@/components/user/panel/bars/Sidebar';
import UserFooter from '@/components/user/panel/bars/Footer';

export const metadata = { title: 'My Account' };
export const instant = false;

export default async function UserPanelLayout({ children, params }) {
  const { id } = await params;
  const user = await getUserSession();
  if (!user) redirect('/user-auth/signin');
  if (user.id !== id) redirect(`/user/${user.id}`);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--bg-subtle)] text-[var(--fg)]">
      <UserSidebar user={user} />
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto">{children}</main>
        <UserFooter />
      </div>
    </div>
  );
}
