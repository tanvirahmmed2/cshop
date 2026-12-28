'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BiLogOut, BiMenu } from 'react-icons/bi';
import { AdminContext } from '@/components/admin/Context';

export default function AdminNavbar({ admin }) {
  const router = useRouter();
  const ctx = useContext(AdminContext);

  async function handleLogout() {
    await fetch('/api/admin-auth/signin', { method: 'DELETE' }).catch(() => {});
    router.push('/admin-auth/signin');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => ctx?.setSidebarOpen?.(!ctx?.sidebarOpen)}
          className="lg:hidden text-2xl text-[var(--fg)] cursor-pointer"
          aria-label="Toggle admin sidebar"
        >
          <BiMenu />
        </button>
        <span className="text-sm font-semibold text-[var(--fg)]">Admin Panel</span>
        <span className="magic-pill magic-pill-primary hidden sm:inline-flex">All Branches</span>
      </div>

      <div className="flex items-center gap-3">
        {admin ? (
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium leading-tight text-[var(--fg)]">{admin.full_name}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{admin.role_name || admin.email}</p>
          </div>
        ) : null}
        <Link href="/" className="magic-btn-secondary py-1.5 px-3 text-xs">Store</Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
        >
          <BiLogOut className="text-sm" />
          <span>Sign Out</span>
        </button>
      </div>
    </header>
  );
}
