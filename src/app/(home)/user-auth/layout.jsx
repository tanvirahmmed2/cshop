import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/middlewares/user';

export const metadata = {
  title: 'Account Access',
  description: 'Sign in, create an account, or recover access to your account.',
};
export const instant = false;

async function UserGuestGate({ children }) {
  const user = await getUserSession();
  if (user) {
    if (user.is_verified) {
      redirect(`/user/${user.id}`);
    }
    redirect(`/verify?email=${encodeURIComponent(user.email || '')}`);
  }
  return children;
}

export default function Layout({ children }) {
  return (
    <Suspense fallback={<div className="w-full min-h-[70vh] flex items-center justify-center"><span className="loader loader-md" /></div>}>
      <UserGuestGate>{children}</UserGuestGate>
    </Suspense>
  );
}
