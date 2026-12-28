'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { ManagerContext } from '@/components/manager/Context';

const MANAGER_GROUPS = [
  {
    label: 'Branch Operations',
    items: [
      { label: 'Dashboard', href: '/manager' },
      { label: 'POS Sale', href: '/manager/sale' },
      { label: 'Orders', href: '/manager/orders' },
      { label: 'Customers', href: '/manager/customers' },
      { label: 'Users', href: '/manager/users' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { label: 'Items', href: '/manager/items' },
      { label: 'Categories', href: '/manager/category' },
      { label: 'Brands', href: '/manager/brands' },
      { label: 'Warehouse', href: '/manager/warehouse' },
      { label: 'Suppliers', href: '/manager/suppliers' },
      { label: 'Purchases', href: '/manager/purchases' },
    ],
  },
  {
    label: 'Team & Finance',
    items: [
      { label: 'Staff', href: '/manager/staffs' },
      { label: 'Payments', href: '/manager/payments' },
      { label: 'Expenses', href: '/manager/expenses' },
      { label: 'Vouchers', href: '/manager/vouchers' },
      { label: 'Reports', href: '/manager/reports' },
    ],
  },
  {
    label: 'Comms & Profile',
    items: [
      { label: 'Tickets', href: '/manager/tickets' },
      { label: 'Contacts', href: '/manager/contacts' },
      { label: 'Live Chats', href: '/manager/live-chats' },
      { label: 'Meta Chats', href: '/manager/meta-chats' },
      { label: 'Issues', href: '/manager/issues' },
      { label: 'Notices', href: '/manager/notices' },
      { label: 'Internal Notice', href: '/manager/internal-notice' },
      { label: 'Notes', href: '/manager/notes' },
      { label: 'Mails', href: '/manager/mails' },
      { label: 'Login Logs', href: '/manager/login-logs' },
      { label: 'Devices', href: '/manager/devices' },
      { label: 'Spam Devices', href: '/manager/spam-devices' },
      { label: 'Profile', href: '/manager/profile' },
    ],
  },
];

export default function ManagerSidebar() {
  const pathname = usePathname();
  const ctx = useContext(ManagerContext);
  const open = Boolean(ctx?.sidebarOpen);
  const close = () => ctx?.setSidebarOpen?.(false);

  return (
    <>
      {open ? <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={close} /> : null}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] flex flex-col transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
          <Link href="/manager" className="flex items-center gap-2 font-semibold text-[var(--primary)]">
            <span className="text-lg">{SITE_NAME}</span>
            <span className="magic-pill magic-pill-secondary text-[10px]">Manager</span>
          </Link>
          <button type="button" onClick={close} className="lg:hidden text-xl cursor-pointer" aria-label="Close">
            <BiX />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {MANAGER_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/manager' && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={close}
                    className={`block rounded-md px-2.5 py-2 text-sm transition-colors ${
                      active
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)] font-medium'
                        : 'text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
