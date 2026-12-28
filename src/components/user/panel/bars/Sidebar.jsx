'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BiLogOut } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';

export default function UserSidebar({ user }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/user/${user?.id || ''}`;

  const items = [
    { label: 'Overview', href: base },
    { label: 'My Orders', href: `${base}/orders` },
    { label: 'Payments', href: `${base}/payments` },
    { label: 'Wishlist', href: `${base}/wishlist` },
    { label: 'My Reviews', href: `${base}/review` },
    { label: 'Support Tickets', href: `${base}/tickets` },
    { label: 'Settings', href: `${base}/settings` },
  ];

  async function handleLogout() {
    await fetch('/api/user-auth/signin', { method: 'DELETE' }).catch(() => {});
    router.push('/user-auth/signin');
    router.refresh();
  }

  return (
    <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--surface)] flex flex-col justify-between p-4 gap-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
          <Link href="/" className="text-lg font-bold text-[var(--primary)]">{SITE_NAME}</Link>
          <span className="magic-pill magic-pill-secondary">Member</span>
        </div>
        {user ? (
          <div className="px-1">
            <p className="text-sm font-semibold text-[var(--fg)] truncate">{user.full_name}</p>
            <p className="text-xs text-[var(--fg-subtle)] truncate">{user.email}</p>
          </div>
        ) : null}
        <nav className="flex flex-row md:flex-col gap-1 overflow-x-auto">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== base && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-md px-3 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-medium'
                    : 'text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
        <Link href="/" className="text-xs text-[var(--fg-muted)] hover:text-[var(--primary)]">Storefront</Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:underline cursor-pointer"
        >
          <BiLogOut />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
}
