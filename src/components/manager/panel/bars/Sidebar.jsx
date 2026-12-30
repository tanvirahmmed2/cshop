'use client';

import { useContext, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiSearch, BiStore, BiUser, BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { ManagerContext } from '@/components/manager/Context';

function isRouteActive(pathname, href) {
  if (!href) return false;
  if (href === '/manager') return pathname === '/manager';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function ManagerSidebar({ modules = [] }) {
  const pathname = usePathname();
  const ctx = useContext(ManagerContext);
  const open = Boolean(ctx?.sidebarOpen);
  const close = () => ctx?.setSidebarOpen?.(false);

  const [filter, setFilter] = useState('');

  const groups = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const sorted = [...modules].sort((a, b) => {
      const oa = Number.isFinite(Number(a?.sort_order)) ? Number(a.sort_order) : 999;
      const ob = Number.isFinite(Number(b?.sort_order)) ? Number(b.sort_order) : 999;
      if (oa !== ob) return oa - ob;
      return String(a?.name || '').localeCompare(String(b?.name || ''));
    });

    const map = new Map();
    for (const mod of sorted) {
      if (mod?.route_path === '/manager/profile') continue;
      if (q) {
        const hay = `${mod.name || ''} ${mod.group_name || ''} ${mod.route_path || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const g = mod.group_name || 'General';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(mod);
    }
    return Array.from(map.entries());
  }, [modules, filter]);

  return (
    <>
      {open ? <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={close} /> : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col border-r border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Manager sidebar"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href="/manager" onClick={close} className="flex items-baseline gap-2 min-w-0">
            <span className="truncate text-base font-medium text-[var(--fg)] hover:text-[var(--primary)] transition-colors">
              {SITE_NAME}
            </span>
            <span className="text-[11px] text-[var(--fg-subtle)]">Manager</span>
          </Link>
          <button
            type="button"
            onClick={close}
            className="lg:hidden p-1 text-xl text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
            aria-label="Close sidebar"
          >
            <BiX />
          </button>
        </div>

        <div className="shrink-0 border-b border-[var(--border)] px-3 py-2.5">
          <div className="relative flex items-center">
            <BiSearch className="pointer-events-none absolute left-2.5 text-sm text-[var(--fg-subtle)]" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter menu..."
              className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-7 text-xs text-[var(--fg)] placeholder:text-[var(--fg-subtle)] outline-none focus:border-[var(--primary)]"
              aria-label="Filter manager menu"
            />
            {filter ? (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="absolute right-2 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
                aria-label="Clear filter"
              >
                <BiX className="text-sm" />
              </button>
            ) : null}
          </div>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-2 py-3">
          {groups.length === 0 ? (
            <p className="px-2 py-2 text-xs text-[var(--fg-subtle)]">No matching modules.</p>
          ) : (
            groups.map(([groupLabel, items], idx) => (
              <div
                key={groupLabel}
                className={idx === 0 ? 'pb-3' : 'border-t border-[var(--border)] pt-3 pb-3'}
              >
                <div className="px-2 pb-1 text-[11px] font-medium text-[var(--fg-subtle)]">
                  {groupLabel}
                </div>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const href = item.route_path;
                    const active = isRouteActive(pathname, href);
                    return (
                      <Link
                        key={item.id || href}
                        href={href}
                        onClick={close}
                        className={`block border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors ${
                          active
                            ? 'border-[var(--primary)] text-[var(--primary)] font-medium'
                            : 'border-transparent text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
                        }`}
                      >
                        {item.name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </nav>

        <div className="shrink-0 border-t border-[var(--border)] px-3 py-2.5 flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
          <Link
            href="/manager/profile"
            onClick={close}
            className={`inline-flex items-center gap-1.5 hover:text-[var(--fg)] transition-colors ${
              isRouteActive(pathname, '/manager/profile') ? 'text-[var(--primary)] font-medium' : ''
            }`}
          >
            <BiUser className="text-sm" />
            <span>Profile</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 hover:text-[var(--fg)] transition-colors">
            <BiStore className="text-sm" />
            <span>Store</span>
          </Link>
        </div>
      </aside>
    </>
  );
}
