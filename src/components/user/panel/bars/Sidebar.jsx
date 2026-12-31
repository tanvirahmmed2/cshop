'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { BiLogOut, BiMoon, BiSun } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';

export default function UserSidebar({ user }) {
  const pathname = usePathname();
  const router = useRouter();
  const base = `/user/${user?.id || ''}`;
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    const sync = () => {
      try {
        const stored = localStorage.getItem('cshop-theme');
        const isDark = stored === 'dark' || (!stored && document.documentElement.classList.contains('dark'));
        setTheme(isDark ? 'dark' : 'light');
      } catch { }
    };
    sync();
    window.addEventListener('cshop-theme-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('cshop-theme-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    document.documentElement.style.colorScheme = next;
    try { localStorage.setItem('cshop-theme', next); } catch { }
    window.dispatchEvent(new Event('cshop-theme-change'));
  }

  const groups = [
    {
      title: 'Account',
      items: [
        { label: 'Overview', href: base },
        { label: 'Security & Sessions', href: `${base}/security` },
        { label: 'Activity Log', href: `${base}/activity` },
      ],
    },
    {
      title: 'Shopping',
      items: [
        { label: 'Orders', href: `${base}/orders` },
        { label: 'Returns & Exchanges', href: `${base}/returns` },
        { label: 'Wishlist', href: `${base}/wishlist` },
        { label: 'Vouchers', href: `${base}/vouchers` },
        { label: 'Addresses', href: `${base}/addresses` },
      ],
    },
    {
      title: 'Finance & Support',
      items: [
        { label: 'Payments', href: `${base}/payments` },
        { label: 'Reviews', href: `${base}/review` },
        { label: 'Tickets', href: `${base}/tickets` },
        { label: 'Settings', href: `${base}/settings` },
      ],
    },
  ];

  async function handleLogout() {
    await fetch('/api/user-auth/signin', { method: 'DELETE' }).catch(() => { });
    router.push('/user-auth/signin');
    router.refresh();
  }

  return (
    <aside className="w-full md:fixed md:inset-y-0 md:left-0 md:z-40 md:h-screen md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--bg)] flex flex-col justify-between">
      <div className="flex flex-col md:flex-1 md:min-h-0">
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-5">
          <Link href="/" className="text-base font-medium text-[var(--fg)] hover:text-[var(--primary)] transition-colors">
            {SITE_NAME}
          </Link>
        </div>

        {user ? (
          <div className="shrink-0 px-5 pt-4 pb-2">
            <p className="text-sm font-medium text-[var(--fg)] truncate">{user.full_name}</p>
            <p className="text-xs text-[var(--fg-subtle)] truncate">{user.email}</p>
          </div>
        ) : null}

        <nav className="flex flex-row md:flex-col gap-3 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto md:flex-1 md:min-h-0 px-3 py-3">
          {groups.map((group) => (
            <div key={group.title} className="flex flex-row md:flex-col gap-0.5 shrink-0">
              <p className="hidden md:block px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">
                {group.title}
              </p>
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== base && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`whitespace-nowrap border-b-2 md:border-b-0 md:border-l-2 py-1.5 px-3 text-sm transition-colors ${
                      active
                        ? 'border-[var(--primary)] text-[var(--primary)] font-medium'
                        : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <BiSun className="text-sm" /> : <BiMoon className="text-sm" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <Link href="/" className="text-[var(--fg-muted)] hover:text-[var(--fg)]">Store</Link>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer"
        >
          <BiLogOut className="text-sm" />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}
