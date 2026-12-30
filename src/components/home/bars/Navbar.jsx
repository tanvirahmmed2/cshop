'use client';

import { useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FaHouseUser } from 'react-icons/fa6';
import { BiCart, BiHeart, BiMenuAltLeft, BiMoon, BiSearch, BiSun, BiX } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { Context } from '../Context';
import BarcodeScanner from '../BarcodeScanner';

const Navbar = () => {
  const router = useRouter();
  const { categories = [], sidebar, setSidebar, wishlistBar, setWishlistBar, wishlistCount = 0, cartBar, setCartBar, cartCount = 0, user } = useContext(Context);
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
      } catch { }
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
    try { localStorage.setItem('cshop-theme', next); } catch { }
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
    router.push(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/products');
  }

  function clearSearch() {
    setQuery('');
    setResults([]);
    setDropdownOpen(false);
  }

  return (
    <nav className="fixed top-0 left-0 right-0 z-40 w-full flex flex-col items-center">
      <div className="w-full bg-primary dark:bg-primary-dark text-light h-14 flex items-center justify-between gap-4 px-4 lg:px-6">
        <Link href="/" className="text-lg font-medium shrink-0">
          {SITE_NAME}
        </Link>

        <div ref={searchWrapRef} className="hidden sm:block flex-1 max-w-xl relative">
          <form onSubmit={submitSearch} className="w-full flex items-center relative">
            <input
              type="search"
              value={query}
              onFocus={() => query.trim().length >= 2 && setDropdownOpen(true)}
              onKeyDown={(e) => e.key === 'Escape' && setDropdownOpen(false)}
              onChange={(e) => {
                const value = e.target.value;
                setQuery(value);
                if (value.trim().length < 2) {
                  setResults([]);
                  setSearching(false);
                }
              }}
              placeholder="Search products, brands, categories..."
              className="w-full rounded-md bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-3.5 py-1.5 pr-14 text-sm outline-none border border-transparent"
              aria-label="Search products"
            />
            {query ? (
              <button
                type="button"
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-8 text-[var(--fg-muted)] hover:text-primary cursor-pointer p-1"
              >
                <BiX className="text-base" />
              </button>
            ) : null}
            <button
              type="submit"
              aria-label="Submit search"
              className="absolute right-2 text-[var(--fg-muted)] hover:text-primary cursor-pointer p-1"
            >
              <BiSearch className="text-base" />
            </button>
          </form>

          {dropdownOpen && query.trim().length >= 2 ? (
            <div className="absolute left-0 right-0 top-full mt-1 rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] overflow-hidden z-50">
              {searching ? (
                <div className="p-4 flex items-center justify-center gap-2 text-xs text-[var(--fg-muted)]">
                  <span className="loader loader-sm" />
                  <span>Searching...</span>
                </div>
              ) : results.length === 0 ? (
                <div className="p-3.5 text-sm text-[var(--fg-muted)]">
                  No products found for &ldquo;{query.trim()}&rdquo;.
                </div>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {results.map((item) => (
                    <Link
                      key={item.id}
                      href={`/products/${item.slug}`}
                      onClick={() => setDropdownOpen(false)}
                      className="flex items-center gap-3 px-3.5 py-2 hover:bg-[var(--surface-hover)] transition-colors"
                    >
                      <div className="h-9 w-9 rounded border border-[var(--border)] bg-[var(--bg)] overflow-hidden shrink-0 flex items-center justify-center">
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
                      <span className="text-sm font-medium text-[var(--primary)] shrink-0">
                        ৳{Number(item.price || 0).toLocaleString()}
                      </span>
                    </Link>
                  ))}
                  <Link
                    href={`/search?q=${encodeURIComponent(query.trim())}`}
                    onClick={() => setDropdownOpen(false)}
                    className="block px-3.5 py-2 text-center text-xs text-[var(--primary)] bg-[var(--bg)] hover:bg-[var(--surface-hover)]"
                  >
                    View all results for &ldquo;{query.trim()}&rdquo; →
                  </Link>
                </div>
              )}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <BarcodeScanner />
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
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm hover:bg-white/10 transition-colors"
            title={user ? user.full_name : 'Sign in'}
          >
            <FaHouseUser className="text-base" />
            <span className="hidden md:inline truncate">{user ? user.full_name : 'Account'}</span>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center justify-center rounded-md px-2 py-1.5 text-lg hover:bg-white/10 cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <BiSun /> : <BiMoon />}
          </button>
          <button
            type="button"
            className="relative flex items-center justify-center rounded-md px-2 py-1.5 text-lg hover:bg-white/10 cursor-pointer"
            onClick={() => { setCartBar(false); setWishlistBar(!wishlistBar); }}
            aria-label="Wishlist"
            title="Wishlist"
          >
            <BiHeart />
            {wishlistCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-red-500 px-1 text-[10px] leading-4 text-white text-center font-medium">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            ) : null}
          </button>
          <button
            type="button"
            className="relative flex items-center justify-center rounded-md px-2 py-1.5 text-lg hover:bg-white/10 cursor-pointer"
            onClick={() => { setWishlistBar(false); setCartBar(!cartBar); }}
            aria-label="Cart"
            title="Cart"
          >
            <BiCart />
            {cartCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 rounded-full bg-secondary px-1 text-[10px] leading-4 text-white text-center font-medium">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            ) : null}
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
        <form onSubmit={submitSearch} className="w-full sm:hidden bg-primary-dark px-4 py-2 flex items-center gap-2 border-t border-white/10">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search products..."
            className="w-full min-w-0 rounded-md bg-[var(--bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-3 py-1.5 text-sm outline-none"
          />
          <button type="submit" className="rounded-md bg-secondary text-white px-3 py-1.5 text-sm font-medium cursor-pointer">
            Go
          </button>
        </form>
      ) : null}
    </nav>
  );
};

export default Navbar;
