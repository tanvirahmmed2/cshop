import { redirect } from 'next/navigation';
export default function AdminAuthIndex() {
  redirect('/admin-auth/signin');
}
