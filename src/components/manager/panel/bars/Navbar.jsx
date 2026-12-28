'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BiLogOut, BiMenu } from 'react-icons/bi';
import { ManagerContext } from '@/components/manager/Context';

export default function ManagerNavbar({ manager }) {
  const router = useRouter();
  const ctx = useContext(ManagerContext);

  async function handleLogout() {
    await fetch('/api/manager-auth/signin', { method: 'DELETE' }).catch(() => {});
    router.push('/control-auth/manager/signin');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => ctx?.setSidebarOpen?.(!ctx?.sidebarOpen)}
          className="lg:hidden text-2xl text-[var(--fg)] cursor-pointer"
          aria-label="Toggle manager sidebar"
        >
          <BiMenu />
        </button>
        <span className="text-sm font-semibold text-[var(--fg)]">Branch Manager</span>
        {manager?.branch_name ? (
          <span className="magic-pill magic-pill-secondary hidden sm:inline-flex">{manager.branch_name}</span>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        {manager ? (
          <div className="hidden sm:block text-right">
            <p className="text-sm font-medium leading-tight text-[var(--fg)]">{manager.full_name}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{manager.role_name || manager.email}</p>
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
