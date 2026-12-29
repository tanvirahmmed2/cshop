import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUserSession } from '@/lib/middlewares/user';

export const instant = false;

async function UserIndexRedirect(): Promise<React.ReactElement | null> {
  const user = await getUserSession();
  if (!user) redirect('/user-auth/signin');
  redirect(`/user/${user.id}`);
  return null;
}

export default function UserIndexPage() {
  return (
    <Suspense fallback={<div className="min-h-screen w-full flex items-center justify-center"><span className="loader loader-md" /></div>}>
      <UserIndexRedirect />
    </Suspense>
  );
}
