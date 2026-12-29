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
        className={`fixed inset-y-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] flex flex-col transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href="/manager" className="flex items-center gap-2 font-semibold text-[var(--primary)]">
            <span className="text-lg">{SITE_NAME}</span>
            <span className="magic-pill magic-pill-secondary text-[10px]">Manager</span>
          </Link>
          <button type="button" onClick={close} className="lg:hidden text-xl cursor-pointer" aria-label="Close">
            <BiX />
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto px-3 py-4 space-y-5">
          {groups.length === 0 ? (
            <p className="px-2.5 text-xs text-[var(--fg-muted)]">No modules assigned to your role.</p>
          ) : (
            groups.map(([groupLabel, items]) => (
              <div key={groupLabel} className="space-y-1">
                <p className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-black dark:text-white">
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
                      className={`block rounded-md px-2.5 py-2 text-sm transition-colors ${
                        active
                          ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-medium'
                          : 'text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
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
