import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/middlewares/user';

export const metadata = {
  title: 'Verify Account',
  description: 'Enter the verification code sent to your email or phone.',
};
export const instant = false;

async function VerifyGuestGate({ children }) {
  const user = await getUserSession();
  if (user && user.is_verified) {
    redirect(`/user/${user.id}`);
  }
  return children;
}

export default function Layout({ children }) {
  return (
    <Suspense fallback={<div className="w-full min-h-[70vh] flex items-center justify-center"><span className="loader loader-md" /></div>}>
      <VerifyGuestGate>{children}</VerifyGuestGate>
    </Suspense>
  );
}
