'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { io } from 'socket.io-client';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getGreeting(hour) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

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
  const [liveStatus, setLiveStatus] = useState('connecting');
  const [lastLiveEvent, setLastLiveEvent] = useState('');

  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState(today.getDate());

  const loadDashboard = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const r = await fetch('/api/admin');
      const j = await r.json();
      if (j?.ok) { setData(j.data); setError(''); }
      else setError(j?.error || 'Failed to load dashboard.');
    } catch {
      setError('Failed to load dashboard data.');
    } finally {
      if (showSpinner) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(true);
  }, [loadDashboard]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const socket = io(url, { path: '/socket.io', transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      setLiveStatus('live');
      socket.emit('stock:subscribe', { scope: 'all' });
    });
    socket.on('disconnect', () => setLiveStatus('offline'));
    socket.on('connect_error', () => setLiveStatus('offline'));
    socket.on('stock:updated', (payload) => {
      setLastLiveEvent(payload?.updatedAt ? new Date(payload.updatedAt).toLocaleTimeString() : new Date().toLocaleTimeString());
      loadDashboard(false);
    });
    return () => { socket.disconnect(); };
  }, [loadDashboard]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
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
  const latestOrders = data?.latestOrders || [];
  const latestPayments = data?.latestPayments || [];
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
      {/* Welcome Banner */}
      <div className="magic-card p-6 bg-[var(--surface)] relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="magic-pill magic-pill-primary">
                {today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className={`magic-pill ${liveStatus === 'live' ? 'magic-pill-secondary' : ''}`}>
                <span className={`h-2 w-2 rounded-full ${liveStatus === 'live' ? 'bg-emerald-500 animate-pulse' : 'bg-[var(--fg-subtle)]'}`} />
                {liveStatus === 'live' ? `Live Stock${lastLiveEvent ? ` · ${lastLiveEvent}` : ''}` : 'Offline'}
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--fg)]">
              {getGreeting(today.getHours())}, {profile?.full_name || 'Administrator'}
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Welcome back to the Monihari Admin Command Center. Monitor orders, payments, and store operations across all branches.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/sale" className="magic-btn-primary">New POS Sale</Link>
            <Link href="/admin/orders" className="magic-btn-secondary">View Orders</Link>
            <Link href="/admin/reports" className="magic-btn-secondary">Reports</Link>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Quick KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="magic-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Today&apos;s Sales</p>
          <p className="mt-1.5 text-xl font-bold text-[var(--fg)]">{fmtMoney(stats.today_sales)}</p>
        </div>
        <div className="magic-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Total Sales</p>
          <p className="mt-1.5 text-xl font-bold text-[var(--fg)]">{fmtMoney(stats.total_sales)}</p>
        </div>
        <div className="magic-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Payments Inflow</p>
          <p className="mt-1.5 text-xl font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">{fmtMoney(stats.total_inflow)}</p>
        </div>
        <div className="magic-card p-4">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Pending Orders</p>
          <p className="mt-1.5 text-xl font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">{stats.pending_orders || 0}</p>
        </div>
        <div className="magic-card p-4 col-span-2 lg:col-span-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Active Branches</p>
          <p className="mt-1.5 text-xl font-bold text-[var(--fg)]">{stats.total_branches || 0}</p>
        </div>
      </div>

      {/* Admin ID Card + Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Digital Admin ID Card */}
        <section className="xl:col-span-5 magic-card overflow-hidden flex flex-col">
          <div className="bg-[var(--primary)] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-85">MONIHARI</p>
              <h2 className="text-base font-bold tracking-wide">Administrator ID Card</h2>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide">
              {profile?.is_super_admin ? 'Super Admin' : (profile?.role_name || 'Admin')}
            </span>
          </div>
          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-lg border-2 border-[var(--primary-border)] bg-[var(--primary-soft)] flex items-center justify-center text-lg font-bold text-[var(--primary)] dark:text-[var(--primary-light)] select-none">
                {getInitials(profile?.full_name)}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-lg font-bold text-[var(--fg)] truncate">{profile?.full_name || '—'}</p>
                <p className="text-sm text-[var(--fg-muted)] truncate">{profile?.designation || profile?.role_name || 'System Administrator'}</p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <span className="magic-pill magic-pill-secondary">{profile?.status || 'active'}</span>
                  <span className="magic-pill font-mono">{profile?.employee_code || `ADM-${String(profile?.id || '').slice(0, 6).toUpperCase()}`}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[var(--border)] text-sm">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Email</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.email || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Phone</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.phone || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Username</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.username || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Scope</p>
                <p className="font-medium text-[var(--fg)]">All Branches (Global)</p>
              </div>
              <div className="sm:col-span-2 min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Last Login</p>
                <p className="font-medium text-[var(--fg)]">
                  {profile?.last_login_at ? new Date(profile.last_login_at).toLocaleString() : 'Active session'}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-dashed border-[var(--border)] flex items-center justify-between text-xs text-[var(--fg-subtle)]">
              <span className="font-mono truncate">ID: {profile?.id || '—'}</span>
              <Link href="/admin/profile" className="font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline shrink-0">
                Edit Profile
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Calendar */}
        <section className="xl:col-span-7 magic-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Calendar</h2>
              <p className="text-xs text-[var(--fg-muted)]">{selectedDateLabel}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={prevMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer" aria-label="Previous month">Prev</button>
              <span className="px-3 text-sm font-semibold text-[var(--fg)] min-w-[140px] text-center">
                {MONTHS[viewMonth]} {viewYear}
              </span>
              <button type="button" onClick={nextMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer" aria-label="Next month">Next</button>
              <button type="button" onClick={goToday} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer ml-1">Today</button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
                {day}
              </div>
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
                        ? 'bg-[var(--primary-soft)] text-[var(--primary)] dark:text-[var(--primary-light)] border-[var(--primary-border)] font-bold'
                        : 'border-transparent text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Latest Orders & Latest Payments */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Latest Orders */}
        <section className="magic-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Latest Orders</h2>
              <p className="text-xs text-[var(--fg-muted)]">Most recent online and POS orders across all branches.</p>
            </div>
            <Link href="/admin/orders" className="text-xs font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
                <tr>
                  <th className="px-4 py-2.5">Order</th>
                  <th className="px-4 py-2.5">Customer / Branch</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {latestOrders.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">No orders recorded yet.</td>
                  </tr>
                ) : latestOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--surface-hover)]/50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link href={`/admin/orders/${o.id}`} className="font-semibold text-[var(--fg)] hover:underline">
                        {o.order_number}
                      </Link>
                      <p className="text-[11px] text-[var(--fg-subtle)]">{new Date(o.placed_at).toLocaleDateString()} · {o.channel}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--fg)] truncate max-w-[160px]">{o.customer_name_snapshot || 'Walk-in'}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)] truncate max-w-[160px]">{o.branch_name || '—'}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="magic-pill">{o.status_name || o.payment_status}</span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <p className="font-semibold text-[var(--fg)]">{fmtMoney(o.total_amount)}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)]">{o.payment_status}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Latest Payments */}
        <section className="magic-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Latest Payments</h2>
              <p className="text-xs text-[var(--fg-muted)]">Recent inflow and outflow transactions.</p>
            </div>
            <Link href="/admin/payments" className="text-xs font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
                <tr>
                  <th className="px-4 py-2.5">Payment</th>
                  <th className="px-4 py-2.5">Method / Ref</th>
                  <th className="px-4 py-2.5">Type</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {latestPayments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">No payments recorded yet.</td>
                  </tr>
                ) : latestPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--surface-hover)]/50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-[var(--fg)] font-mono text-xs">{p.payment_number}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)]">{new Date(p.paid_at).toLocaleDateString()} · {p.branch_name || 'Central'}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-[var(--fg)] capitalize">{String(p.payment_method || '').replace(/_/g, ' ')}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)]">{p.order_number || p.reference_type}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`magic-pill ${p.direction === 'inflow' ? 'magic-pill-secondary' : 'magic-pill-primary'}`}>
                        {p.direction}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <p className={`font-semibold ${p.direction === 'inflow' ? 'text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]' : 'text-[var(--primary)] dark:text-[var(--primary-light)]'}`}>
                        {p.direction === 'inflow' ? '+' : '-'}{fmtMoney(p.amount)}
                      </p>
                      <p className="text-[11px] text-[var(--fg-subtle)]">{p.status}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
