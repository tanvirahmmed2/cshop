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
      } catch {}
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
    try { localStorage.setItem('cshop-theme', next); } catch {}
    window.dispatchEvent(new Event('cshop-theme-change'));
  }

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
    <aside className="w-full md:fixed md:inset-y-0 md:left-0 md:z-40 md:h-screen md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-[var(--border)] bg-[var(--surface)] flex flex-col justify-between p-4 gap-4">
      <div className="flex flex-col gap-4 md:flex-1 md:min-h-0">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border)] pb-3">
          <Link href="/" className="text-lg font-bold text-[var(--primary)]">{SITE_NAME}</Link>
          <span className="magic-pill magic-pill-secondary">Member</span>
        </div>
        {user ? (
          <div className="shrink-0 px-1">
            <p className="text-sm font-semibold text-[var(--fg)] truncate">{user.full_name}</p>
            <p className="text-xs text-[var(--fg-subtle)] truncate">{user.email}</p>
          </div>
        ) : null}
        <nav className="flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-x-hidden md:overflow-y-auto md:flex-1 md:min-h-0">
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
      <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-xs text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <BiSun /> : <BiMoon />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <Link href="/" className="text-xs text-[var(--fg-muted)] hover:text-[var(--primary)]">Storefront</Link>
        </div>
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
