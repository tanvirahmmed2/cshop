'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FaHouseUser } from 'react-icons/fa6';
import { BsFillCartCheckFill } from 'react-icons/bs';
import { BiMenuAltLeft, BiMoon, BiSearch, BiSun, BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { Context } from '../Context';

const Navbar = () => {
  const router = useRouter();
  const { categories = [], sidebar, setSidebar, wishlistBar, setWishlistBar, user } = useContext(Context);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [theme, setTheme] = useState('light');
  const searchWrapRef = useRef(null);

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

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/home/search?q=${encodeURIComponent(trimmed)}&limit=6`, {
          signal: controller.signal,
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
          setResults(Array.isArray(json.data) ? json.data : []);
          setDropdownOpen(true);
        }
      } catch (err) {
        if (err.name !== 'AbortError') setResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function submitSearch(e) {
    e.preventDefault();
    const trimmed = query.trim();
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/items');
  }

  function clearSearch() {
    setQuery('');
    setResults([]);
    setDropdownOpen(false);
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 w-full flex flex-col items-center shadow-xs">
      <div className="w-full bg-primary dark:bg-primary-dark text-light h-14 flex items-center justify-between gap-4 px-4 lg:px-8">
        <Link href="/" className="text-2xl font-bold tracking-tight shrink-0">
          {SITE_NAME}
        </Link>

        <div ref={searchWrapRef} className="hidden sm:block flex-1 relative px-2 lg:px-8">
          <form onSubmit={submitSearch} className="w-full flex items-center relative">
            <input
              type="search"
              value={query}
              onFocus={() => query.trim().length >= 2 && setDropdownOpen(true)}
              onKeyDown={(e) => e.key === 'Escape' && setDropdownOpen(false)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, brands, categories, SKU..."
              className="w-full rounded-md bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-4 py-2 pr-16 text-sm outline-none border border-transparent focus:ring-2 focus:ring-secondary"
              aria-label="Search products"
            />
            {query ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-9 text-[var(--fg-muted)] hover:text-primary cursor-pointer p-1"
              >
                <BiX className="text-lg" />
              </button>
            ) : null}
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-2.5 text-[var(--fg-muted)] hover:text-primary cursor-pointer p-1"
            >
              <BiSearch className="text-lg" />
            </button>
          </form>

          {dropdownOpen && query.trim().length >= 2 ? (
            <div className="absolute left-2 right-2 lg:left-8 lg:right-8 top-full mt-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] shadow-xl overflow-hidden z-50">
              {searching ? (
                <div className="p-4 flex items-center justify-center gap-2 text-xs text-[var(--fg-muted)]">
                  <span className="loader loader-sm" />
                  <span>Searching...</span>
                </div>
              ) : results.length === 0 ? (
                <div className="p-4 text-sm text-[var(--fg-muted)]">
                  No products found for &ldquo;{query.trim()}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {results.map((item) => (
                    <Link
                      key={item.id}
                      href={`/items/${item.slug}`}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--surface-hover)] transition-colors"
                    >
                      <div className="h-10 w-10 rounded-md bg-[var(--surface-muted)] overflow-hidden shrink-0 flex items-center justify-center">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <BiSearch className="text-[var(--fg-subtle)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate text-[var(--fg)]">{item.name}</p>
                        <p className="text-xs text-[var(--fg-subtle)] truncate">
                          {item.category_name || item.brand_name || 'Product'}
                        </p>
                      </div>
                      <span className="text-sm font-semibold text-[var(--primary)] shrink-0">
                        ৳{Number(item.price || 0).toLocaleString()}
                      </span>
                    </Link>
                  ))}
                  <Link
                    href={`/search?q=${encodeURIComponent(query.trim())}`}
                    onClick={() => setDropdownOpen(false)}
                    className="block px-4 py-2.5 text-center text-xs font-medium text-[var(--primary)] bg-[var(--surface-muted)] hover:bg-[var(--surface-hover)]"
                  >
                    View all results for &ldquo;{query.trim()}&rdquo; →
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="sm:hidden text-xl p-1.5 cursor-pointer hover:bg-white/10 rounded-md"
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            aria-label="Toggle search"
          >
            <BiSearch />
          </button>
          <Link
            href={user?.id ? `/user/${user.id}` : '/user-auth/signin'}
            className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm hover:bg-white/10 transition-colors"
            title={user ? user.full_name : 'Sign in'}
          >
            <FaHouseUser className="text-lg" />
            <span className="hidden md:inline truncate">{user ? user.full_name : 'Account'}</span>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center justify-center rounded-md px-2.5 py-1.5 text-lg hover:bg-white/10 cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <BiSun /> : <BiMoon />}
          </button>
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

      {mobileSearchOpen ? (
        <form onSubmit={submitSearch} className="w-full sm:hidden bg-primary-dark px-4 py-2.5 flex items-center gap-2 border-t border-white/10">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products, SKU..."
            className="w-full min-w-0 rounded-md bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-3 py-1.5 text-sm outline-none"
          />
          <button type="submit" className="rounded-md bg-secondary text-white px-3 py-1.5 text-sm font-medium cursor-pointer">
            Go
          </button>
        </form>
      ) : null}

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
                categories.slice(0, 14).map((cat) => (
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
          <Link href="/faqs" className="hover:text-secondary-light">FAQs</Link>
          <Link href="/help" className="hover:text-secondary-light">Help</Link>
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
