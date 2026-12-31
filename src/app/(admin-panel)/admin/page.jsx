'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getInitials(name) {
  return String(name || 'AD')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'AD';
}

function fmtMoney(val) {
  return `৳${Number(val || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;
}

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const loadDashboard = useCallback(async () => {
    try {
      const r = await fetch('/api/admin');
      const j = await r.json();
      if (j?.ok) {
        setData(j.data);
        setError('');
      } else {
        setError(j?.error || 'Failed to load dashboard.');
      }
    } catch {
      setError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(loadDashboard, 0);
    return () => clearTimeout(t);
  }, [loadDashboard]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear((y) => y - 1); }
    else setViewMonth((m) => m - 1);
    setSelectedDay(1);
  }

  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear((y) => y + 1); }
    else setViewMonth((m) => m + 1);
    setSelectedDay(1);
  }

  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDay(today.getDate());
  }

  const profile = data?.profile;
  const stats = data?.stats || {};
  const isCurrentMonth = viewYear === today.getFullYear() && viewMonth === today.getMonth();
  const selectedDateLabel = new Date(viewYear, viewMonth, selectedDay).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });

  if (loading) {
    return (
      <div className="w-full py-16 flex items-center justify-center">
        <span className="loader loader-md" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-6">
      {error ? (
        <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Calendar & Admin Info */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-7 magic-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="panel-section-title">Calendar</h2>
              <p className="text-xs text-[var(--fg-muted)]">{selectedDateLabel}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={prevMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer">Prev</button>
              <span className="px-3 text-sm font-medium text-[var(--fg)] min-w-[140px] text-center">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button type="button" onClick={nextMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer">Next</button>
              <button type="button" onClick={goToday} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer ml-1">Today</button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1.5 text-[11px] font-medium text-[var(--fg-subtle)]">{day}</div>
            ))}
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-10" />;
              const isToday = isCurrentMonth && day === today.getDate();
              const isSelected = day === selectedDay;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`h-10 rounded-md text-sm font-medium transition-colors cursor-pointer border ${
                    isSelected
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : isToday
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-border)]'
                        : 'border-transparent text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 magic-card overflow-hidden flex flex-col">
          <div className="bg-[var(--primary)] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-medium opacity-85">ADMIN INFO</p>
              <h2 className="text-base font-medium">{profile?.full_name || 'Administrator'}</h2>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-medium">
              {profile?.is_super_admin ? 'Super Admin' : (profile?.role_name || 'Admin')}
            </span>
          </div>
          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-soft)] flex items-center justify-center text-lg font-medium text-[var(--primary)] select-none">
                {getInitials(profile?.full_name)}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-base font-medium text-[var(--fg)] truncate">{profile?.full_name || '—'}</p>
                <p className="text-sm text-[var(--fg-muted)] truncate">{profile?.designation || profile?.role_name || 'Administrator'}</p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <span className="panel-badge capitalize">{profile?.status || 'active'}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[var(--border)] text-sm">
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--fg-subtle)]">Email</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.email || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--fg-subtle)]">Phone</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.phone || '—'}</p>
              </div>
              <div className="sm:col-span-2 min-w-0">
                <p className="text-[11px] text-[var(--fg-subtle)]">Last Login</p>
                <p className="font-medium text-[var(--fg)]">
                  {profile?.last_login_at ? new Date(profile.last_login_at).toLocaleString() : 'Active session'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-dashed border-[var(--border)] flex items-center justify-between text-xs text-[var(--fg-subtle)]">
              <span className="font-mono truncate">ID: {String(profile?.id || '—').slice(0, 12)}</span>
              <Link href="/admin/profile" className="font-medium text-[var(--primary)] hover:underline shrink-0">
                Profile
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* 6 Requested Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Total Item</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--fg)]">{Number(stats.total_items || 0).toLocaleString()}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Total Product</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--fg)]">{Number(stats.total_products || 0).toLocaleString()}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Pending Order</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--primary)]">{Number(stats.pending_orders || 0).toLocaleString()}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Today Sale</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--fg)]">{fmtMoney(stats.today_sale)}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Total Cash Balance</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--secondary)]">{fmtMoney(stats.total_cash_balance)}</p>
        </div>
        <div className="panel-card">
          <p className="text-xs font-medium text-[var(--fg-subtle)]">Total Stock Items Price</p>
          <p className="mt-1.5 text-2xl font-medium tabular-nums text-[var(--fg)]">{fmtMoney(stats.total_stock_price)}</p>
        </div>
      </div>
    </div>
  );
}
