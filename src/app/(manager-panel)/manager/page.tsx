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
  return String(name || 'MG')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'MG';
}

function fmtMoney(val) {
  return `৳${Number(val || 0).toLocaleString('en-BD', { maximumFractionDigits: 2 })}`;
}

export default function ManagerDashboardPage() {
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
      const r = await fetch('/api/manager');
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
  const summary = data?.summary || {};
  const dailyTrend = data?.dailyTrend || [];
  const topSales = data?.topSales || [];
  const stockOutProducts = data?.stockOutProducts || [];
  const maxTrend = Math.max(1, ...dailyTrend.flatMap((d) => [Number(d.sales || 0), Number(d.purchases || 0)]));
  const maxQty = Math.max(1, ...topSales.map((t) => Number(t.total_qty || 0)));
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
              <span className="magic-pill magic-pill-secondary">
                Branch: {profile?.branch_name || 'Unassigned'}
              </span>
              <span className="magic-pill">
                {today.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
              <span className={`magic-pill ${liveStatus === 'live' ? 'magic-pill-secondary' : ''}`}>
                <span className={`h-2 w-2 rounded-full ${liveStatus === 'live' ? 'bg-emerald-500 animate-pulse' : 'bg-[var(--fg-subtle)]'}`} />
                {liveStatus === 'live' ? `Live Stock${lastLiveEvent ? ` · ${lastLiveEvent}` : ''}` : 'Offline'}
              </span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--fg)]">
              {getGreeting(today.getHours())}, {profile?.full_name || 'Manager'}
            </h1>
            <p className="text-sm text-[var(--fg-muted)]">
              Branch sales vs purchase performance, top-selling products, and stock-out alerts for your branch.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/manager/sale" className="magic-btn-primary">New POS Sale</Link>
            <Link href="/manager/purchases" className="magic-btn-secondary">Purchases</Link>
            <Link href="/manager/reports" className="magic-btn-secondary">Branch Reports</Link>
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">
          {error}
        </div>
      ) : null}

      {/* Manager ID Card + Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-5 magic-card overflow-hidden flex flex-col">
          <div className="bg-[var(--secondary-dark)] text-white px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.2em] uppercase opacity-85">MONIHARI</p>
              <h2 className="text-base font-bold tracking-wide">Branch Manager ID Card</h2>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide">
              {profile?.role_name || 'Manager'}
            </span>
          </div>
          <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
            <div className="flex items-start gap-4">
              <div className="h-14 w-14 shrink-0 rounded-lg border-2 border-[var(--secondary-border)] bg-[var(--secondary-soft)] flex items-center justify-center text-lg font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)] select-none">
                {getInitials(profile?.full_name)}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-lg font-bold text-[var(--fg)] truncate">{profile?.full_name || '—'}</p>
                <p className="text-sm text-[var(--fg-muted)] truncate">{profile?.designation || 'Branch Manager'}</p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <span className="magic-pill magic-pill-secondary">{profile?.status || 'active'}</span>
                  <span className="magic-pill font-mono">{profile?.employee_code || `MGR-${String(profile?.id || '').slice(0, 6).toUpperCase()}`}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[var(--border)] text-sm">
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Assigned Branch</p>
                <p className="font-semibold text-[var(--fg)] truncate">{profile?.branch_name || '—'}{profile?.branch_code ? ` (${profile.branch_code})` : ''}</p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] uppercase tracking-wide text-[var(--fg-subtle)]">Phone</p>
                <p className="font-medium text-[var(--fg)] truncate">{profile?.phone || '—'}</p>
              </div>
              <div className="min-w-0 sm:col-span-2">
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
              <Link href="/manager/profile" className="font-medium text-[var(--secondary-dark)] dark:text-[var(--secondary-light)] hover:underline shrink-0">
                View Profile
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
                      ? 'bg-[var(--secondary-dark)] text-white border-[var(--secondary-dark)]'
                      : isToday
                        ? 'bg-[var(--secondary-soft)] text-[var(--secondary-dark)] dark:text-[var(--secondary-light)] border-[var(--secondary-border)] font-bold'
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

      {/* Branch Sale & Purchase Analysis */}
      <section className="magic-card p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--fg)]">Branch Sale &amp; Purchase Analysis</h2>
            <p className="text-xs text-[var(--fg-muted)]">Monthly snapshot and 7-day comparison for {profile?.branch_name || 'your branch'}.</p>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--secondary)]" /> Sales</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" /> Purchases</span>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <p className="text-xs uppercase text-[var(--fg-subtle)]">Sales Today</p>
            <p className="mt-1 text-lg font-bold text-[var(--fg)]">{fmtMoney(summary.sales_today)}</p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <p className="text-xs uppercase text-[var(--fg-subtle)]">Sales (This Month)</p>
            <p className="mt-1 text-lg font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">{fmtMoney(summary.sales_month)}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{summary.orders_month || 0} orders</p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <p className="text-xs uppercase text-[var(--fg-subtle)]">Purchases (This Month)</p>
            <p className="mt-1 text-lg font-bold text-[var(--primary)] dark:text-[var(--primary-light)]">{fmtMoney(summary.purchases_month)}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{summary.purchase_count_month || 0} purchases</p>
          </div>
          <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-4">
            <p className="text-xs uppercase text-[var(--fg-subtle)]">Net Difference</p>
            <p className={`mt-1 text-lg font-bold ${Number(summary.net_month || 0) >= 0 ? 'text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]' : 'text-[var(--primary)] dark:text-[var(--primary-light)]'}`}>
              {fmtMoney(summary.net_month)}
            </p>
            <p className="text-[11px] text-[var(--fg-subtle)]">Sales − Purchases</p>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-t border-[var(--border)]">
          {dailyTrend.map((d) => {
            const sPct = Math.round((Number(d.sales || 0) / maxTrend) * 100);
            const pPct = Math.round((Number(d.purchases || 0) / maxTrend) * 100);
            return (
              <div key={d.day_key} className="flex flex-col items-center h-full justify-end gap-1.5 min-w-0">
                <div className="flex items-end justify-center gap-1 w-full h-32">
                  <div
                    className="w-3 sm:w-4 rounded-t bg-[var(--secondary)] transition-all"
                    style={{ height: `${Math.max(sPct, d.sales > 0 ? 6 : 2)}%` }}
                    title={`Sales ${d.day_key}: ${fmtMoney(d.sales)}`}
                  />
                  <div
                    className="w-3 sm:w-4 rounded-t bg-[var(--primary)] transition-all"
                    style={{ height: `${Math.max(pPct, d.purchases > 0 ? 6 : 2)}%` }}
                    title={`Purchases ${d.day_key}: ${fmtMoney(d.purchases)}`}
                  />
                </div>
                <span className="text-[11px] font-medium text-[var(--fg-muted)]">{d.day_label}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Top Sales & Stock Out Products */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Top Sales */}
        <section className="magic-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Top Sales</h2>
              <p className="text-xs text-[var(--fg-muted)]">Best-selling product variants in your branch.</p>
            </div>
            <Link href="/manager/reports/sales" className="text-xs font-medium text-[var(--secondary-dark)] dark:text-[var(--secondary-light)] hover:underline">
              Sales Report
            </Link>
          </div>
          <div className="p-5 space-y-3">
            {topSales.length === 0 ? (
              <p className="text-sm text-[var(--fg-muted)] py-6 text-center">No sales recorded in this branch yet.</p>
            ) : topSales.map((item, idx) => {
              const pct = Math.round((Number(item.total_qty || 0) / maxQty) * 100);
              return (
                <div key={`${item.sku}-${idx}`} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--fg)] truncate block">
                        {idx + 1}. {item.product_name}
                      </span>
                      <span className="text-[11px] text-[var(--fg-subtle)]">
                        {item.variant_name} · <span className="font-mono">{item.sku}</span>
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold text-[var(--fg)]">{item.total_qty} sold</p>
                      <p className="text-[11px] text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">{fmtMoney(item.total_revenue)}</p>
                    </div>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--secondary)]" style={{ width: `${Math.max(pct, 4)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Stock Out / Low Stock Products */}
        <section className="magic-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-[var(--fg)]">Stock Out &amp; Low Stock Products</h2>
              <p className="text-xs text-[var(--fg-muted)]">Variants at or below their reorder threshold.</p>
            </div>
            <Link href="/manager/reports/stocks" className="text-xs font-medium text-[var(--primary)] dark:text-[var(--primary-light)] hover:underline">
              Stock Report
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">SKU</th>
                  <th className="px-4 py-2.5">Available</th>
                  <th className="px-4 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {stockOutProducts.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">All tracked branch variants are well stocked.</td>
                  </tr>
                ) : stockOutProducts.map((item) => {
                  const isOut = Number(item.available_quantity || 0) <= 0;
                  return (
                    <tr key={item.variant_id} className="hover:bg-[var(--surface-hover)]/50">
                      <td className="px-4 py-3">
                        <Link href={`/manager/items/${item.product_slug}`} className="font-medium text-[var(--fg)] hover:underline block truncate max-w-[190px]">
                          {item.product_name}
                        </Link>
                        <p className="text-[11px] text-[var(--fg-subtle)]">{item.variant_name}{item.rack_location ? ` · Rack ${item.rack_location}` : ''}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-[var(--fg-muted)]">{item.sku}</td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold">
                        {item.available_quantity} <span className="text-[11px] font-normal text-[var(--fg-subtle)]">/ min {item.low_stock_threshold}</span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <span className={`magic-pill ${isOut ? 'magic-pill-primary' : ''}`}>
                          {isOut ? 'Out of Stock' : 'Low Stock'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
