'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminSteadfastPage() {
  const [rows, setRows] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [config, setConfig] = useState({ configured: false, missing_keys: [] });
  const [courierBalance, setCourierBalance] = useState(null);
  const [stats, setStats] = useState({ total: 0, delivered: 0, returned: 0, in_transit: 0, total_cod: 0 });
  const [statuses, setStatuses] = useState([]);
  const [search, setSearch] = useState('');
  const [courierStatus, setCourierStatus] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) sp.set('search', search.trim());
      if (courierStatus) sp.set('courier_status', courierStatus);
      const res = await fetch(`/api/admin/steadfast?${sp.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setPendingOrders(Array.isArray(json.meta?.pending_orders) ? json.meta.pending_orders : []);
        setConfig(json.meta?.config || { configured: false, missing_keys: [] });
        setCourierBalance(json.meta?.courier_balance ?? null);
        setStats(json.meta?.stats || { total: 0, delivered: 0, returned: 0, in_transit: 0, total_cod: 0 });
        setStatuses(Array.isArray(json.meta?.statuses) ? json.meta.statuses : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        toast.error(json.error || 'Could not load Steadfast orders.');
      }
    } catch {
      toast.error('Network error while loading Steadfast orders.');
    } finally {
      setLoading(false);
    }
  }, [page, search, courierStatus]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function runAction(action, orderId) {
    setBusyId(orderId);
    try {
      const res = await fetch('/api/admin/steadfast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, order_id: orderId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Action failed.');
        return;
      }
      toast.success(json.message || 'Done.');
      load();
    } catch {
      toast.error('Network error.');
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Steadfast Orders</h1>
          <p className="panel-subtitle">Manage, dispatch, and sync parcels via Steadfast Courier.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/parcel-sale" className="magic-btn-primary text-xs">+ New Parcel Sale</Link>
          <button type="button" onClick={load} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>

        </div>
      </div>

      {!config.configured ? (
        <div className="rounded-md border border-amber-400/60 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
          <p className="font-medium">Steadfast API is not configured</p>
          <p className="text-xs mt-0.5">Missing keys in <code>.env</code>: {(config.missing_keys || []).join(', ')}.</p>
        </div>
      ) : (
        <div className="rounded-md border border-emerald-400/50 px-4 py-2 text-xs text-emerald-700 dark:text-emerald-300 flex flex-wrap items-center justify-between gap-2">
          <span>Steadfast Connected {courierBalance !== null ? `· Merchant Balance: ${fmtMoney(courierBalance)}` : ''}</span>
          <span>Webhook: <code>/api/webhooks/steadfast</code></span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="panel-stat"><p className="panel-stat-label">Total Shipments</p><p className="panel-stat-value">{stats.total}</p></div>
        <div className="panel-stat"><p className="panel-stat-label">In Transit</p><p className="panel-stat-value">{stats.in_transit}</p></div>
        <div className="panel-stat"><p className="panel-stat-label">Delivered</p><p className="panel-stat-value">{stats.delivered}</p></div>
        <div className="panel-stat"><p className="panel-stat-label">Returned</p><p className="panel-stat-value">{stats.returned}</p></div>
        <div className="panel-stat"><p className="panel-stat-label">Pending COD</p><p className="panel-stat-value">{fmtMoney(stats.total_cod)}</p></div>
      </div>

      {pendingOrders.length > 0 ? (
        <div className="panel-card space-y-3">
          <h2 className="panel-section-title">Ready to Dispatch ({pendingOrders.length})</h2>
          <div className="panel-table-wrap">
            <table className="panel-table">
              <thead>
                <tr><th>Order #</th><th>Customer</th><th>Address</th><th>COD Due</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {pendingOrders.map((o) => {
                  const addr = o.shipping_address_snapshot || {};
                  const cod = o.payment_status === 'paid' ? 0 : Math.max(Number(o.total_amount) - Number(o.paid_amount || 0), 0);
                  return (
                    <tr key={o.id}>
                      <td><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs text-[var(--primary)] hover:underline">{o.order_number}</Link></td>
                      <td className="text-xs"><p className="font-medium">{o.customer_name_snapshot || '—'}</p><p className="text-[var(--fg-muted)]">{o.customer_phone_snapshot || ''}</p></td>
                      <td className="text-xs max-w-[220px] truncate">{[addr.address_line_1, addr.city].filter(Boolean).join(', ') || '—'}</td>
                      <td className="text-xs">{fmtMoney(cod)}</td>
                      <td className="text-right">
                        <button type="button" disabled={!config.configured || busyId === o.id} onClick={() => runAction('dispatch', o.id)} className="magic-btn-primary !py-1 !px-2.5 text-xs cursor-pointer disabled:opacity-40">
                          {busyId === o.id ? 'Sending...' : 'Send to Steadfast'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="panel-card grid grid-cols-1 md:grid-cols-3 gap-3">
        <input type="search" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} placeholder="Search order #, consignment, tracking, phone..." className="input-style min-w-0 md:col-span-2" />
        <select value={courierStatus} onChange={(e) => { setPage(1); setCourierStatus(e.target.value); }} className="input-style min-w-0">
          <option value="">All Courier Statuses</option>
          {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Branch</th>
              <th>Customer</th>
              <th>Consignment / Tracking</th>
              <th>Courier Status</th>
              <th>Amount / COD</th>
              <th>Shipped</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No Steadfast orders found.</td></tr>
            ) : rows.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`} className="font-mono text-xs text-[var(--primary)] hover:underline">{o.order_number}</Link></td>
                <td className="text-xs">{o.branch_name || '—'}</td>
                <td className="text-xs"><p className="font-medium">{o.customer_name_snapshot || '—'}</p><p className="text-[var(--fg-muted)]">{o.customer_phone_snapshot || ''}</p></td>
                <td className="font-mono text-xs"><p>{o.courier_consignment_id || '—'}</p><p className="text-[var(--fg-muted)]">{o.courier_tracking_code || ''}</p></td>
                <td><span className="panel-badge">{o.courier_status || o.status_name || '—'}</span></td>
                <td className="text-xs"><p>{fmtMoney(o.total_amount)}</p><p className="text-[var(--fg-muted)]">COD: {o.payment_status === 'paid' ? '৳0' : fmtMoney(o.due_amount)}</p></td>
                <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{o.shipped_at ? new Date(o.shipped_at).toLocaleDateString() : new Date(o.placed_at).toLocaleDateString()}</td>
                <td className="text-right whitespace-nowrap">
                  <button type="button" disabled={!config.configured || busyId === o.id} onClick={() => runAction('sync', o.id)} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer disabled:opacity-40">
                    {busyId === o.id ? '...' : 'Sync'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
