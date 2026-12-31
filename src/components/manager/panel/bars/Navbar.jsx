'use client';

import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BiLogOut, BiMenu, BiMoon, BiSearch, BiSun, BiX } from 'react-icons/bi';
import { ManagerContext } from '@/components/manager/Context';

export default function ManagerNavbar({ manager, modules = [] }) {
  const router = useRouter();
  const ctx = useContext(ManagerContext);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [theme, setTheme] = useState('light');
  const inputRef = useRef(null);
  const wrapRef = useRef(null);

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return modules.slice(0, 10);
    return modules.filter(
      (m) =>
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.group_name || '').toLowerCase().includes(q) ||
        String(m.code || '').toLowerCase().includes(q) ||
        String(m.route_path || '').toLowerCase().includes(q)
    );
  }, [modules, search]);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    }
    function onClickOutside(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  function navigateTo(mod) {
    if (!mod?.route_path) return;
    setOpen(false);
    setSearch('');
    inputRef.current?.blur();
    router.push(mod.route_path);
  }

  function handleInputKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[activeIndex]) navigateTo(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
    }
  }

  async function handleLogout() {
    await fetch('/api/manager-auth/signin', { method: 'DELETE' }).catch(() => {});
    router.push('/control-auth/manager/signin');
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)] px-4 lg:px-6">
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => ctx?.setSidebarOpen?.(!ctx?.sidebarOpen)}
          className="lg:hidden text-xl text-[var(--fg)] cursor-pointer"
          aria-label="Toggle manager sidebar"
        >
          <BiMenu />
        </button>
        <span className="text-sm font-medium text-[var(--fg)]">Manager</span>
        {manager?.branch_name ? (
          <span className="hidden md:inline text-xs text-[var(--fg-subtle)]">{manager.branch_name}</span>
        ) : null}
      </div>

      <div ref={wrapRef} className="relative hidden sm:block flex-1 max-w-sm">
        <div className="relative flex items-center">
          <BiSearch className="pointer-events-none absolute left-3 text-sm text-[var(--fg-subtle)]" />
          <input
            ref={inputRef}
            type="search"
            value={search}
            onFocus={() => setOpen(true)}
            onChange={(e) => { setSearch(e.target.value); setActiveIndex(0); setOpen(true); }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search modules..."
            className="w-full rounded-md border border-[var(--border)] bg-[var(--bg)] py-1.5 pl-8 pr-8 text-sm text-[var(--fg)] placeholder:text-[var(--fg-subtle)] outline-none focus:border-[var(--primary)]"
            aria-label="Search manager modules"
          />
          {search ? (
            <button
              type="button"
              onClick={() => { setSearch(''); setActiveIndex(0); inputRef.current?.focus(); }}
              className="absolute right-2.5 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
              aria-label="Clear module search"
            >
              <BiX className="text-base" />
            </button>
          ) : null}
        </div>

        {open ? (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--bg)]">
            {filtered.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-[var(--fg-muted)]">No matching modules.</p>
            ) : (
              filtered.map((mod, idx) => (
                <button
                  key={mod.id || mod.route_path}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => navigateTo(mod)}
                  className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm cursor-pointer transition-colors ${
                    idx === activeIndex
                      ? 'bg-[var(--surface-hover)] text-[var(--primary)]'
                      : 'text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="truncate">{mod.name}</span>
                  <span className="shrink-0 text-xs text-[var(--fg-subtle)]">{mod.group_name}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {manager ? (
          <span className="hidden xl:inline text-xs text-[var(--fg-muted)]">{manager.full_name}</span>
        ) : null}
        <button
          type="button"
          onClick={toggleTheme}
          className="p-1.5 text-lg text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer transition-colors"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <BiSun /> : <BiMoon />}
        </button>
        <Link href="/" className="text-xs text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors">
          Store
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 text-xs text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer transition-colors"
          aria-label="Sign out"
        >
          <BiLogOut className="text-base" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
}
