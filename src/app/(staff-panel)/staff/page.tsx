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
  return String(name || 'ST')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'ST';
}

export default function StaffDashboardPage() {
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
      const r = await fetch('/api/staff');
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

  const branchId = data?.profile?.branch_id || null;
  useEffect(() => {
    if (!branchId) return;
    const url = process.env.NEXT_PUBLIC_SOCKET_URL || undefined;
    const socket = io(url, { path: '/socket.io', transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      setLiveStatus('live');
      socket.emit('stock:subscribe', { branchId });
    });
    socket.on('disconnect', () => setLiveStatus('offline'));
    socket.on('connect_error', () => setLiveStatus('offline'));
    socket.on('stock:updated', (payload) => {
      if (payload?.branchId && payload.branchId !== branchId) return;
      setLastLiveEvent(payload?.updatedAt ? new Date(payload.updatedAt).toLocaleTimeString() : new Date().toLocaleTimeString());
      loadDashboard(false);
    });
    return () => { socket.disconnect(); };
  }, [branchId, loadDashboard]);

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
  const stockSummary = data?.stockSummary || {};
  const stockAlerts = data?.stockAlerts || [];
  const activityLogs = data?.activityLogs || [];

  const totalVariants = Math.max(1, Number(stockSummary.total_variants || 0));
  const inPct = Math.round((Number(stockSummary.in_stock_count || 0) / totalVariants) * 100);
  const lowPct = Math.round((Number(stockSummary.low_stock_count || 0) / totalVariants) * 100);
  const outPct = Math.round((Number(stockSummary.out_of_stock_count || 0) / totalVariants) * 100);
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
      {/* Welcome Header */}
      <div className="magic-card p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="magic-pill magic-pill-primary">
                Branch: {profile?.branch_name || 'Unassigned'}
              </span>
              {profile?.shift ? <span className="magic-pill capitalize">Shift: {profile.shift.replace(/_/g, ' ')}</span> : null}
              <span className="magic-pill">
                {today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className={`magic-pill ${liveStatus === 'live' ? 'magic-pill-secondary' : ''}`}>
                <span className={`h-2 w-2 rounded-full ${liveStatus === 'live' ? 'bg-emerald-500 animate-pulse' : 'bg-[var(--fg-subtle)]'}`} />
                {liveStatus === 'live' ? `Live Stock${lastLiveEvent ? ` · ${lastLiveEvent}` : ''}` : 'Offline'}
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--fg)]">
              {getGreeting(today.getHours())}, {profile?.full_name || 'Staff Member'}
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Branch stock health overview and recent team activity log for your assigned branch.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/staff/sale" className="magic-btn-primary">New POS Sale</Link>
            <Link href="/staff/items" className="magic-btn-secondary">Branch Catalog</Link>
            <Link href="/staff/orders" className="magic-btn-secondary">Orders</Link>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Staff ID Card + Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 magic-card overflow-hidden flex flex-col">
          <div className="bg-[var(--fg)] text-[var(--bg)] px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-75">MONIHARI</p>
              <h2 className="text-base font-bold tracking-wide">Staff Member ID Card</h2>
            </div>
            <span className="rounded-full bg-[var(--primary)] text-white px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide">
              {profile?.role_name || 'Staff'}
            </span>
          </div>
          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-lg border-2 border-[var(--border-hover)] bg-[var(--surface-muted)] flex items-center justify-center text-lg font-bold text-[var(--fg)] select-none">
                {getInitials(profile?.full_name)}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-lg font-bold text-[var(--fg)] truncate">{profile?.full_name || '—'}</p>
                <p className="text-sm text-[var(--fg-muted)] truncate">{profile?.designation || profile?.role_name || 'Store Staff'}</p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <span className="magic-pill magic-pill-secondary">{profile?.status || 'active'}</span>
                  <span className="magic-pill font-mono">{profile?.employee_code || `STF-${String(profile?.id || '').slice(0, 6).toUpperCase()}`}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[var(--border)] text-sm">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Assigned Branch</p>
                <p className="font-semibold text-[var(--fg)] truncate">{profile?.branch_name || '—'}{profile?.branch_code ? ` (${profile.branch_code})` : ''}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Shift</p>
                <p className="font-medium text-[var(--fg)] capitalize">{profile?.shift ? profile.shift.replace(/_/g, ' ') : '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Phone</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.phone || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Email</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.email || '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Joined</p>
                <p className="font-medium text-[var(--fg)]">{profile?.joining_date ? new Date(profile.joining_date).toLocaleDateString() : '—'}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Last Login</p>
                <p className="font-medium text-[var(--fg)]">{profile?.last_login_at ? new Date(profile.last_login_at).toLocaleDateString() : 'Active'}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-dashed border-[var(--border)] flex items-center justify-between text-xs text-[var(--fg-subtle)]">
              <span className="font-mono truncate">ID: {profile?.id || '—'}</span>
              <Link href="/staff/profile" className="font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline shrink-0">
                My Profile
              </Link>
            </div>
          </div>
        </section>

        <section className="xl:col-span-7 magic-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Calendar</h2>
              <p className="text-xs text-[var(--fg-muted)]">{selectedDateLabel}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={prevMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer">Prev</button>
              <span className="px-3 text-sm font-semibold text-[var(--fg)] min-w-[140px] text-center">{MONTHS[viewMonth]} {viewYear}</span>
              <button type="button" onClick={nextMonth} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer">Next</button>
              <button type="button" onClick={goToday} className="magic-btn-secondary py-1.5 px-2.5 text-xs cursor-pointer ml-1">Today</button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">{day}</div>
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

      {/* Branch Stock Analysis & Activity Log */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Branch Stock Analysis */}
        <section className="xl:col-span-7 magic-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Branch Stock Analysis</h2>
              <p className="text-xs text-[var(--fg-muted)]">Real-time variant availability inside {profile?.branch_name || 'your branch'}.</p>
            </div>
            <Link href="/staff/reports/stocks" className="text-xs font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline">
              Full Report
            </Link>
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="text-[11px] uppercase text-[var(--fg-subtle)]">Variants</p>
                <p className="text-lg font-bold text-[var(--fg)]">{stockSummary.total_variants || 0}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="text-[11px] uppercase text-[var(--fg-subtle)]">In Stock</p>
                <p className="text-lg font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">{stockSummary.in_stock_count || 0}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="text-[11px] uppercase text-[var(--fg-subtle)]">Low Stock</p>
                <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{stockSummary.low_stock_count || 0}</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
                <p className="text-[11px] uppercase text-[var(--fg-subtle)]">Out of Stock</p>
                <p className="text-lg font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">{stockSummary.out_of_stock_count || 0}</p>
              </div>
            </div>

            {/* Proportional health bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-[var(--fg-muted)]">
                <span>Available Units: <strong className="text-[var(--fg)]">{stockSummary.available_units || 0}</strong> / {stockSummary.total_units || 0}</span>
                <span>Damaged: <strong className="text-[var(--fg)]">{stockSummary.damaged_units || 0}</strong></span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden flex">
                {inPct > 0 ? <div className="h-full bg-[var(--secondary)]" style={{ width: `${inPct}%` }} title={`In Stock: ${inPct}%`} /> : null}
                {lowPct > 0 ? <div className="h-full bg-amber-500" style={{ width: `${lowPct}%` }} title={`Low Stock: ${lowPct}%`} /> : null}
                {outPct > 0 ? <div className="h-full bg-[var(--primary)]" style={{ width: `${outPct}%` }} title={`Out of Stock: ${outPct}%`} /> : null}
              </div>
            </div>

            <div className="overflow-x-auto border border-[var(--border)] rounded-lg">
              <table className="w-full text-left text-sm">
                <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
                  <tr>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Avail.</th>
                    <th className="px-3 py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {stockAlerts.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-[var(--fg-muted)]">No stock records found for this branch.</td>
                    </tr>
                  ) : stockAlerts.map((item) => {
                    const avail = Number(item.available_quantity || 0);
                    const min = Number(item.low_stock_threshold || 0);
                    const statusLabel = avail <= 0 ? 'Out' : avail <= min ? 'Low' : 'OK';
                    return (
                      <tr key={item.variant_id} className="hover:bg-[var(--surface-hover)]/50">
                        <td className="px-3 py-2.5">
                          <Link href={`/staff/items/${item.product_slug}`} className="font-medium text-[var(--fg)] hover:underline block truncate max-w-[180px]">
                            {item.product_name}
                          </Link>
                          <p className="text-[11px] text-[var(--fg-subtle)]">{item.variant_name}{item.rack_location ? ` · Rack ${item.rack_location}` : ''}</p>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-[var(--fg-muted)]">{item.sku}</td>
                        <td className="px-3 py-2.5 font-semibold">{avail}</td>
                        <td className="px-3 py-2.5 text-right">
                          <span className={`magic-pill ${statusLabel === 'Out' ? 'magic-pill-primary' : statusLabel === 'OK' ? 'magic-pill-secondary' : ''}`}>
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Branch Activity Log */}
        <section className="xl:col-span-5 magic-card overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Activity Log</h2>
              <p className="text-xs text-[var(--fg-muted)]">Recent actions recorded in your branch.</p>
            </div>
            <Link href="/staff/staffs/activity-logs" className="text-xs font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)] flex-1 overflow-y-auto max-h-[500px]">
            {activityLogs.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-[var(--fg-muted)]">No branch activity recorded yet.</p>
            ) : activityLogs.map((log) => (
              <div key={log.id} className="px-5 py-3.5 space-y-1 hover:bg-[var(--surface-hover)]/40">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="magic-pill font-mono text-[11px]">{log.module}</span>
                    <span className="text-xs font-semibold text-[var(--fg)] truncate">{log.action}</span>
                  </div>
                  <span className="text-[11px] text-[var(--fg-subtle)] whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-[var(--fg-muted)]">
                  <strong className="text-[var(--fg)]">{log.actor_name || 'Staff'}</strong>
                  {log.description ? ` — ${log.description}` : log.entity_type ? ` updated ${log.entity_type}` : ''}
                </p>
                {log.ip_address ? (
                  <p className="text-[10px] font-mono text-[var(--fg-subtle)]">IP: {log.ip_address}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
