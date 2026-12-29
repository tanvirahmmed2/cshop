'use client';

import { useContext, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { ManagerContext } from '@/components/manager/Context';

export default function ManagerSidebar({ modules = [] }) {
  const pathname = usePathname();
  const ctx = useContext(ManagerContext);
  const open = Boolean(ctx?.sidebarOpen);
  const close = () => ctx?.setSidebarOpen?.(false);

  const groups = useMemo(() => {
    const map = new Map();
    for (const mod of modules) {
      const g = mod.group_name || 'General';
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(mod);
    }
    return Array.from(map.entries());
  }, [modules]);

  return (
    <>
      {open ? <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={close} /> : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-[var(--border)] bg-[var(--bg)] flex flex-col transition-transform lg:translate-x-0 ${
 open ? 'translate-x-0' : '-translate-x-full'
 }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-5">
          <Link href="/manager" className="text-base font-medium text-[var(--fg)] hover:text-[var(--primary)] transition-colors">
            {SITE_NAME}
          </Link>
          <button type="button" onClick={close} className="lg:hidden text-xl text-[var(--fg-muted)] cursor-pointer" aria-label="Close">
            <BiX />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-4">
          {groups.length === 0 ? (
            <p className="px-2 text-xs text-[var(--fg-subtle)]">No modules assigned.</p>
          ) : (
            groups.map(([groupLabel, items]) => (
              <div key={groupLabel} className="space-y-0.5">
                <p className="px-2 pb-1 text-[11px] font-medium text-[var(--fg-subtle)]">
                  {groupLabel}
                </p>
                {items.map((item) => {
                  const href = item.route_path;
                  const active = pathname === href || (href !== '/manager' && pathname.startsWith(`${href}/`));
                  return (
                    <Link
                      key={item.id || href}
                      href={href}
                      onClick={close}
                      className={`block border-l-2 py-1.5 pl-3 pr-2 text-sm transition-colors ${
 active
 ? 'border-[var(--primary)] text-[var(--primary)] font-medium'
 : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
 }`}
                    >
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            ))
          )}
        </nav>
      </aside>
    </>
  );
}
