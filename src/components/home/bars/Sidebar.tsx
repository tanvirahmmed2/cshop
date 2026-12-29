'use client';

import { useContext } from 'react';
import Link from 'next/link';
import { BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { Context } from '../Context';

const Sidebar = () => {
  const { sidebar, setSidebar, user } = useContext(Context);
  const close = () => setSidebar(false);

  return (
    <aside
      className={`fixed inset-0 z-50 bg-black/40 ${sidebar ? 'flex' : 'hidden'} md:hidden`}
      onClick={close}
    >
      <div
        className="w-72 max-w-[85vw] bg-[var(--surface)] text-[var(--fg)] h-full flex flex-col justify-between p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <Link href="/" className="text-xl font-bold text-primary" onClick={close}>
              {SITE_NAME}
            </Link>
            <button type="button" className="text-2xl cursor-pointer" onClick={close} aria-label="Close menu">
              <BiX />
            </button>
          </div>
          <nav className="flex flex-col gap-1 text-sm">
            {[
              ['/items', 'Products'],
              ['/items/category', 'Categories'],
              ['/brands', 'Brands'],
              ['/branches', 'Branches'],
              ['/vouchers', 'Vouchers'],
              ['/reviews', 'Reviews'],
              ['/track-orders', 'Track Order'],
              ['/faqs', 'FAQs'],
              ['/help', 'Help Center'],
              ['/about', 'About'],
            ].map(([href, label]) => (
              <Link key={href} href={href} onClick={close} className="rounded-md px-3 py-2 hover:bg-[var(--surface-hover)]">
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 text-sm">
          <Link href="/contact" onClick={close} className="text-[var(--fg-muted)] hover:text-primary">Contact</Link>
          <Link href={user?.id ? `/user/${user.id}` : '/user-auth/signin'} onClick={close} className="font-medium text-primary">
            {user ? 'My Account' : 'Sign In'}
          </Link>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
