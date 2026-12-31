import { redirect } from 'next/navigation';
import { getManagerSession } from '@/lib/middlewares/manager';
import { getStaffSession } from '@/lib/middlewares/staff';

export const instant = false;

export default async function ControlAuthIndex() {
  const manager = await getManagerSession();
  if (manager) redirect('/manager');
  const staff = await getStaffSession();
  if (staff) redirect('/staff');
  redirect('/control-auth/manager/signin');
}
