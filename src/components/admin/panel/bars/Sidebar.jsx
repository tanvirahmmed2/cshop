'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { AdminContext } from '@/components/admin/Context';

const ADMIN_GROUPS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin' },
      { label: 'POS Sale', href: '/admin/sale' },
      { label: 'Branches', href: '/admin/branches' },
      { label: 'Alerts', href: '/admin/alerts' },
    ],
  },
  {
    label: 'Catalog & Stock',
    items: [
      { label: 'Items', href: '/admin/items' },
      { label: 'Categories', href: '/admin/category' },
      { label: 'Brands', href: '/admin/brands' },
      { label: 'Warehouse', href: '/admin/warehouse' },
      { label: 'Suppliers', href: '/admin/suppliers' },
      { label: 'Purchases', href: '/admin/purchases' },
    ],
  },
  {
    label: 'Sales & CRM',
    items: [
      { label: 'Orders', href: '/admin/orders' },
      { label: 'Payments', href: '/admin/payments' },
      { label: 'Vouchers', href: '/admin/vouchers' },
      { label: 'Customers', href: '/admin/customers' },
      { label: 'Users', href: '/admin/users' },
    ],
  },
  {
    label: 'Finance & Equity',
    items: [
      { label: 'Expenses', href: '/admin/expenses' },
      { label: 'Shares', href: '/admin/shares' },
      { label: 'Shareholders', href: '/admin/shares-holders' },
      { label: 'Withdrawals', href: '/admin/withdrawals' },
      { label: 'Reports', href: '/admin/reports' },
    ],
  },
  {
    label: 'Team & Support',
    items: [
      { label: 'Admins', href: '/admin/admins' },
      { label: 'Managers', href: '/admin/managers' },
      { label: 'Staff', href: '/admin/staffs' },
      { label: 'Tickets', href: '/admin/tickets' },
      { label: 'Contacts', href: '/admin/contacts' },
      { label: 'Live Chats', href: '/admin/live-chats' },
      { label: 'Meta Chats', href: '/admin/meta-chats' },
      { label: 'Issues', href: '/admin/issues' },
      { label: 'Applications', href: '/admin/applications' },
      { label: 'Notices', href: '/admin/notices' },
      { label: 'Internal Notice', href: '/admin/internal-notice' },
      { label: 'Notes', href: '/admin/notes' },
      { label: 'Mails', href: '/admin/mails' },
    ],
  },
  {
    label: 'System',
    items: [
      { label: 'Activity Logs', href: '/admin/activity-logs' },
      { label: 'Login Logs', href: '/admin/login-logs' },
      { label: 'Devices', href: '/admin/devices' },
      { label: 'Spam Devices', href: '/admin/spam-devices' },
      { label: 'FAQs', href: '/admin/faqs' },
      { label: 'Helps', href: '/admin/helps' },
      { label: 'Settings', href: '/admin/settings' },
      { label: 'Backup', href: '/admin/backup' },
      { label: 'Profile', href: '/admin/profile' },
    ],
  },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const ctx = useContext(AdminContext);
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
          <Link href="/admin" className="flex items-center gap-2 font-semibold text-[var(--primary)]">
            <span className="text-lg">{SITE_NAME}</span>
            <span className="magic-pill magic-pill-primary text-[10px]">Admin</span>
          </Link>
          <button type="button" onClick={close} className="lg:hidden text-xl cursor-pointer" aria-label="Close">
            <BiX />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {ADMIN_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--fg-subtle)]">{group.label}</p>
              {group.items.map((item) => {
                const active = pathname === item.href || (item.href !== '/admin' && pathname.startsWith(`${item.href}/`));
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
