'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import UserOrderSlipModal from '@/components/user/panel/slips/OrderSlip';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

function UserOrdersInner({ params }) {
  const { id: userId } = use(params);
  const sp = useSearchParams();
  const placedNumber = sp.get('placed') || '';
  const placedOrderId = sp.get('orderId') || '';
  const paymentParam = sp.get('payment') || '';
  const paymentOrder = sp.get('order') || '';

  const [rows, setRows] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [slipOrder, setSlipOrder] = useState(null);
  const [openingId, setOpeningId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), limit: '20' });
      if (status) p.set('status', status);
      if (search.trim()) p.set('search', search.trim());
      const r = await fetch(`/api/user/orders?${p.toString()}`);
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(j.data || []);
        setStatuses(j.meta?.statuses || []);
        setMeta({ total: j.meta?.total || 0, totalPages: j.meta?.totalPages || 1 });
      }
    } finally {
      setLoading(false);
    }
  }, [page, status, search]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function openSlip(orderId, autoPrint = false) {
    if (!orderId) return;
    setOpeningId(orderId);
    try {
      const res = await fetch(`/api/user/orders/${orderId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.data) {
        toast.error(json.error || 'Could not load order slip.');
        return;
      }
      if (autoPrint) {
        printOrderSlip(json.data);
      } else {
        setSlipOrder(json.data);
      }
    } catch {
      toast.error('Network error while loading order slip.');
    } finally {
      setOpeningId('');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">My Orders</h1>
          <p className="panel-subtitle">Includes online orders and in-store POS orders linked to your phone number.</p>
        </div>
        <span className="panel-badge">Total: {meta.total}</span>
      </div>

      {paymentParam === 'success' && paymentOrder ? (
        <div className="panel-alert-success">
          Payment confirmed for order <span className="font-mono font-medium">{paymentOrder}</span>.
        </div>
      ) : paymentParam === 'pending' && paymentOrder ? (
        <div className="panel-card !p-3 text-sm text-[var(--fg-muted)]">
          Payment is still being verified for order <span className="font-mono font-medium">{paymentOrder}</span>. Refresh shortly.
        </div>
      ) : null}

      {placedNumber ? (
        <div className="panel-alert-success flex flex-wrap items-center justify-between gap-2">
          <span>Order <span className="font-mono font-medium">{placedNumber}</span> placed successfully.</span>
          {placedOrderId ? (
            <button
              type="button"
              onClick={() => openSlip(placedOrderId, true)}
              disabled={openingId === placedOrderId}
              className="magic-btn-primary !py-1.5 !px-3 text-xs cursor-pointer disabled:opacity-50"
            >
              {openingId === placedOrderId ? 'Preparing...' : 'Download Order Slip (PDF)'}
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="panel-card grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder="Search order #..."
          className="input-style min-w-0"
        />
        <select
          value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          className="input-style min-w-0"
        >
          <option value="">All Statuses</option>
          {statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
        </select>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Channel</th>
              <th>Status</th>
              <th>Total / Paid</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No orders found.</td></tr>
            ) : rows.map((o) => (
              <tr key={o.id}>
                <td className="font-mono text-xs">
                  <Link href={`/user/${userId}/orders/${o.id}`} className="text-[var(--primary)] hover:underline">
                    {o.order_number}
                  </Link>
                </td>
                <td className="capitalize text-xs">{o.channel}</td>
                <td><span className="panel-badge capitalize">{o.status_name || o.status_code}</span></td>
                <td className="text-xs">৳{Number(o.total_amount).toFixed(2)} / ৳{Number(o.paid_amount).toFixed(2)}</td>
                <td className="text-xs text-[var(--fg-muted)]">{new Date(o.placed_at).toLocaleDateString()}</td>
                <td>
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <Link
                      href={`/user/${userId}/orders/${o.id}`}
                      className="magic-btn-secondary !py-1 !px-2.5 text-xs"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      disabled={openingId === o.id}
                      onClick={() => openSlip(o.id, false)}
                      className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer disabled:opacity-50"
                    >
                      {openingId === o.id ? 'Loading...' : 'Order Slip'}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <span>Page {page} of {meta.totalPages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Previous</button>
          <button type="button" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="magic-btn-secondary cursor-pointer disabled:opacity-50">Next</button>
        </div>
      </div>

      <UserOrderSlipModal order={slipOrder} onClose={() => setSlipOrder(null)} />
    </div>
  );
}

export default function UserOrdersPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserOrdersInner params={params} />
    </Suspense>
  );
}
