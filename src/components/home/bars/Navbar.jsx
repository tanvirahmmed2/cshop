'use client';

import { useContext, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FaHouseUser } from 'react-icons/fa6';
import { BsFillCartCheckFill } from 'react-icons/bs';
import { BiMenuAltLeft, BiSearch } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { Context } from '../Context';

const Navbar = () => {
  const router = useRouter();
  const { categories = [], sidebar, setSidebar, wishlistBar, setWishlistBar, user } = useContext(Context);
  const [query, setQuery] = useState('');

  function onSearch(e) {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/items');
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 w-full flex flex-col items-center shadow-xs">
      <div className="w-full bg-primary dark:bg-primary-dark text-light h-14 flex items-center justify-between gap-4 px-4 lg:px-8">
        <Link href="/" className="text-2xl font-bold tracking-tight shrink-0">
          {SITE_NAME}
        </Link>

        <form onSubmit={onSearch} className="hidden sm:flex flex-1 max-w-lg items-center relative">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, brands, SKUs..."
            className="w-full rounded-md bg-white/95 text-dark placeholder:text-dark/50 px-3.5 py-1.5 pr-9 text-sm outline-none focus:ring-2 focus:ring-secondary"
          />
          <button type="submit" aria-label="Search" className="absolute right-2.5 text-dark/70 hover:text-primary cursor-pointer">
            <BiSearch className="text-lg" />
          </button>
        </form>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={user?.id ? `/user/${user.id}` : '/user-auth/signin'}
            className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm hover:bg-white/10 transition-colors"
            title={user ? user.full_name : 'Sign in'}
          >
            <FaHouseUser className="text-lg" />
            <span className="hidden md:inline max-w-28 truncate">{user ? user.full_name : 'Account'}</span>
          </Link>
          <button
            type="button"
            className="hidden md:flex items-center justify-center rounded-md px-3 py-1.5 text-lg hover:bg-white/10 cursor-pointer"
            onClick={() => setWishlistBar(!wishlistBar)}
            aria-label="Wishlist"
          >
            <BsFillCartCheckFill />
          </button>
          <button
            type="button"
            className="md:hidden text-2xl p-1 cursor-pointer"
            onClick={() => setSidebar(!sidebar)}
            aria-label="Menu"
          >
            <BiMenuAltLeft />
          </button>
        </div>
      </div>

      <div className="w-full bg-primary-dark/95 dark:bg-primary text-light h-11 hidden md:flex items-center justify-between px-4 lg:px-8 text-sm">
        <div className="flex items-center gap-6 h-full">
          <div className="relative group h-full flex items-center">
            <Link href="/items/category" className="h-full flex items-center font-medium hover:text-secondary-light">
              Categories
            </Link>
            <div className="absolute top-11 left-0 hidden group-hover:flex flex-col min-w-60 rounded-b-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] shadow-lg py-2 z-50">
              {categories.length === 0 ? (
                <p className="px-4 py-2 text-xs text-[var(--fg-muted)]">No categories yet</p>
              ) : (
                categories.slice(0, 12).map((cat) => (
                  <Link
                    key={cat.id || cat.slug}
                    href={`/items/category/${cat.slug}`}
                    className="px-4 py-2 text-sm hover:bg-[var(--surface-hover)] hover:text-[var(--primary)]"
                  >
                    {cat.name}
                  </Link>
                ))
              )}
            </div>
          </div>
          <Link href="/items" className="hover:text-secondary-light">Products</Link>
          <Link href="/brands" className="hover:text-secondary-light">Brands</Link>
          <Link href="/branches" className="hover:text-secondary-light">Branches</Link>
          <Link href="/vouchers" className="hover:text-secondary-light">Vouchers</Link>
          <Link href="/reviews" className="hover:text-secondary-light">Reviews</Link>
        </div>

        <div className="flex items-center gap-5">
          <Link href="/track-orders" className="hover:text-secondary-light">Track Order</Link>
          <Link href="/contact" className="hover:text-secondary-light">Contact</Link>
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
