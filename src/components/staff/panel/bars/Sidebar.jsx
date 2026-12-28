'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { StaffContext } from '@/components/staff/Context';

const STAFF_GROUPS = [
  {
    label: 'Daily Work',
    items: [
      { label: 'Dashboard', href: '/staff' },
      { label: 'POS Sale', href: '/staff/sale' },
      { label: 'Orders', href: '/staff/orders' },
      { label: 'Customers', href: '/staff/customers' },
      { label: 'Users', href: '/staff/users' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { label: 'Items', href: '/staff/items' },
      { label: 'Categories', href: '/staff/category' },
      { label: 'Brands', href: '/staff/brands' },
      { label: 'Warehouse', href: '/staff/warehouse' },
      { label: 'Suppliers', href: '/staff/suppliers' },
      { label: 'Purchases', href: '/staff/purchases' },
      { label: 'Payments', href: '/staff/payments' },
      { label: 'Vouchers', href: '/staff/vouchers' },
      { label: 'Reports', href: '/staff/reports' },
    ],
  },
  {
    label: 'Support & Account',
    items: [
      { label: 'Tickets', href: '/staff/tickets' },
      { label: 'Contacts', href: '/staff/contacts' },
      { label: 'Live Chats', href: '/staff/live-chats' },
      { label: 'Meta Chats', href: '/staff/meta-chats' },
      { label: 'Issues', href: '/staff/issues' },
      { label: 'Notices', href: '/staff/notices' },
      { label: 'Internal Notice', href: '/staff/internal-notice' },
      { label: 'Notes', href: '/staff/notes' },
      { label: 'Mails', href: '/staff/mails' },
      { label: 'Login Logs', href: '/staff/login-logs' },
      { label: 'Devices', href: '/staff/devices' },
      { label: 'Spam Devices', href: '/staff/spam-devices' },
      { label: 'Profile', href: '/staff/profile' },
    ],
  },
];

export default function StaffSidebar() {
  const pathname = usePathname();
  const ctx = useContext(StaffContext);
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
          <Link href="/staff" className="flex items-center gap-2 font-semibold text-[var(--primary)]">
            <span className="text-lg">{SITE_NAME}</span>
            <span className="magic-pill magic-pill-secondary text-[10px]">Staff</span>
          </Link>
          <button type="button" onClick={close} className="lg:hidden text-xl cursor-pointer" aria-label="Close">
            <BiX />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {STAFF_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/staff' && pathname.startsWith(`${item.href}/`));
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
