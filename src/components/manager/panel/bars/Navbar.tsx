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
    setActiveIndex(0);
  }, [search]);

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
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/95 backdrop-blur-sm px-4 lg:px-6 w-full">
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => ctx?.setSidebarOpen?.(!ctx?.sidebarOpen)}
          className="lg:hidden text-2xl text-[var(--fg)] cursor-pointer"
          aria-label="Toggle manager sidebar"
        >
          <BiMenu />
        </button>
        <span className="text-sm font-semibold text-[var(--fg)]">Branch Manager</span>
        {manager?.branch_name ? (
          <span className="magic-pill magic-pill-secondary hidden md:inline-flex">{manager.branch_name}</span>
        ) : null}
      </div>

      <div ref={wrapRef} className="relative flex-1 max-w-md hidden sm:block">
        <div className="relative flex items-center">
          <BiSearch className="absolute left-3 text-[var(--fg-subtle)] pointer-events-none" />
          <input
            ref={inputRef}
            type="search"
            value={search}
            onFocus={() => setOpen(true)}
            onChange={(e) => { setSearch(e.target.value); setOpen(true); }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search modules..."
            className="input-style min-w-0 py-1.5 pl-9 pr-16 text-sm"
            aria-label="Search manager modules"
          />
          {search ? (
            <button
              type="button"
              onClick={() => { setSearch(''); inputRef.current?.focus(); }}
              className="absolute right-12 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
              aria-label="Clear module search"
            >
              <BiX className="text-base" />
            </button>
          ) : null}
          <kbd className="pointer-events-none absolute right-2 rounded border border-[var(--border)] bg-[var(--surface-muted)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--fg-subtle)]">
            Ctrl+K
          </kbd>
        </div>

        {open ? (
          <div className="absolute left-0 right-0 top-full mt-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xl overflow-hidden z-50 max-h-80 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="px-4 py-3 text-xs text-[var(--fg-muted)]">No matching allowed modules.</p>
            ) : (
              filtered.map((mod, idx) => (
                <button
                  key={mod.id || mod.route_path}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => navigateTo(mod)}
                  className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-sm cursor-pointer transition-colors ${
                    idx === activeIndex
                      ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                      : 'text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">{mod.name}</p>
                    <p className="text-[11px] text-[var(--fg-subtle)] truncate">{mod.group_name} • {mod.route_path}</p>
                  </div>
                  <span className="text-[10px] font-mono text-[var(--fg-subtle)] shrink-0">↵</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {manager ? (
          <div className="hidden xl:block text-right">
            <p className="text-sm font-medium leading-tight text-[var(--fg)]">{manager.full_name}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{manager.role_name || manager.email}</p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={toggleTheme}
          className="magic-btn-secondary py-1.5 px-2.5 text-sm cursor-pointer"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <BiSun /> : <BiMoon />}
        </button>
        <Link href="/" className="magic-btn-secondary py-1.5 px-3 text-xs">Store</Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
        >
          <BiLogOut className="text-sm" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
