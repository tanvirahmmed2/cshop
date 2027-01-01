'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';
import { printOrderSlip } from '@/lib/slips/orderSlip';

function OrderDetailInner({ params }) {
  const { id } = use(params);
  const [order, setOrder] = useState(null);
  const [statuses, setStatuses] = useState([]);
  const [statusCode, setStatusCode] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/orders/${id}`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      setOrder(json.data);
      setStatuses(json.meta?.statuses || []);
      setStatusCode(json.data.status_code || '');
      setPaymentStatus(json.data.payment_status || '');
      setError('');
    } else {
      setError(json.error || 'Order not found.');
    }
  }, [id]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  async function runAction(payload, okMsg) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Action failed.');
        return;
      }
      toast.success(json.message || okMsg);
      load();
    } catch {
      toast.error('Network error.');
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) {
    return <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-700 dark:text-rose-300">{error}</div>;
  }
  if (!order) return <div className="py-10 text-center"><span className="loader loader-sm" /></div>;

  const addr = order.shipping_address_snapshot || null;
  const isTerminal = ['returned', 'cancelled', 'refunded'].includes(order.status_code);

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">Order {order.order_number}</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            {order.branch_name || '—'} · {order.channel} · {order.payment_method || '—'} · Stock: {order.stock_state || 'none'} · {new Date(order.placed_at).toLocaleString()}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => printOrderSlip(order)} className="magic-btn-secondary text-xs cursor-pointer">Print Order Slip</button>
          <Link href="/admin/orders" className="magic-btn-secondary text-xs">Back to Orders</Link>
        </div>
      </div>

      {/* Lifecycle & Courier Dispatch Actions (works for both online & POS orders) */}
      <div className="magic-card p-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || isTerminal || order.status_code === 'confirmed'} onClick={() => runAction({ action: 'confirm' }, 'Order confirmed.')} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--primary)] cursor-pointer disabled:opacity-40">
          Confirm
        </button>
        <button type="button" disabled={busy || isTerminal || Boolean(order.courier_consignment_id)} onClick={() => runAction({ action: 'dispatch_courier', courier: 'pathao' }, 'Dispatched to Pathao.')} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--primary)] cursor-pointer disabled:opacity-40">
          Send to Pathao
        </button>
        <button type="button" disabled={busy || isTerminal || Boolean(order.courier_consignment_id)} onClick={() => runAction({ action: 'dispatch_courier', courier: 'steadfast' }, 'Dispatched to Steadfast.')} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs hover:border-[var(--primary)] cursor-pointer disabled:opacity-40">
          Send to Steadfast
        </button>
        <button type="button" disabled={busy || isTerminal || order.status_code === 'completed'} onClick={() => runAction({ action: 'deliver' }, 'Marked delivered & completed.')} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-40">
          Mark Delivered
        </button>
        <button type="button" disabled={busy || order.status_code === 'returned'} onClick={() => runAction({ action: 'return', reason: 'Returned by customer' }, 'Marked returned, payment reversed & stock restored.')} className="rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-600 cursor-pointer disabled:opacity-40">
          Mark Returned
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="magic-card p-4 text-sm space-y-1">
          <p className="text-xs text-[var(--fg-subtle)]">Customer & Shipping</p>
          <p className="font-medium">{order.customer_name_snapshot || 'Walk-in'}</p>
          <p className="text-xs">{order.customer_phone_snapshot || '—'}</p>
          {addr ? (
            <p className="text-xs text-[var(--fg-muted)] pt-1">
              {addr.address_line_1}{addr.address_line_2 ? `, ${addr.address_line_2}` : ''}, {addr.city}
            </p>
          ) : null}
          {order.courier_consignment_id ? (
            <p className="text-xs text-[var(--primary)] pt-1">
              {order.courier_name || order.courier_provider}: {order.courier_consignment_id} ({order.courier_status || 'shipped'})
            </p>
          ) : null}
        </div>
        <div className="magic-card p-4 text-sm space-y-1">
          <p className="text-xs text-[var(--fg-subtle)]">Totals</p>
          <p>Total: <span className="font-medium">৳{Number(order.total_amount).toFixed(2)}</span></p>
          <p className="text-xs">Paid: ৳{Number(order.paid_amount).toFixed(2)} · Due: ৳{Number(order.due_amount).toFixed(2)}</p>
          <p className="text-xs capitalize">Status: {order.status_name || order.status_code} · Payment: {order.payment_status}</p>
          {order.paystation_trx_id ? <p className="text-xs font-mono text-[var(--fg-muted)]">PayStation Trx: {order.paystation_trx_id}</p> : null}
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); runAction({ action: 'update', status_code: statusCode, payment_status: paymentStatus }, 'Order updated.'); }}
          className="magic-card p-4 space-y-2"
        >
          <select value={statusCode} onChange={(e) => setStatusCode(e.target.value)} className="input-style min-w-0 py-1.5 text-xs">
            {statuses.map((s) => <option key={s.id} value={s.code}>{s.name}</option>)}
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="input-style min-w-0 py-1.5 text-xs">
            <option value="unpaid">unpaid</option>
            <option value="partial">partial</option>
            <option value="paid">paid</option>
            <option value="refunded">refunded</option>
          </select>
          <button type="submit" disabled={busy} className="magic-btn-primary w-full py-1.5 text-xs cursor-pointer disabled:opacity-50">Update Status</button>
        </form>
      </div>

      <div className="magic-card overflow-x-auto">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
            <tr><th className="px-4 py-3">Item</th><th className="px-4 py-3">Barcode</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Unit Price</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Line Total</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(order.items || []).map((it) => (
              <tr key={it.id}>
                <td className="px-4 py-3">{it.product_name_snapshot}{it.variant_name_snapshot && it.variant_name_snapshot !== 'Default' ? ` — ${it.variant_name_snapshot}` : ''}</td>
                <td className="px-4 py-3 font-mono text-xs">{it.barcode || '—'}</td>
                <td className="px-4 py-3">{it.quantity}</td>
                <td className="px-4 py-3">৳{Number(it.unit_price).toFixed(2)}</td>
                <td className="px-4 py-3 text-xs">৳{Number(it.discount_amount || 0).toFixed(2)}</td>
                <td className="px-4 py-3 font-medium">৳{Number(it.line_total).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(order.payments || []).length > 0 ? (
        <div className="magic-card overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">Order Payment Ledger</div>
          <table className="panel-table">
            <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
              <tr><th className="px-4 py-2.5">Ref</th><th className="px-4 py-2.5">Type</th><th className="px-4 py-2.5">Method</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Date</th></tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {order.payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 font-mono text-xs">{p.payment_number}</td>
                  <td className="px-4 py-2.5 text-xs">{p.reference_type} ({p.direction})</td>
                  <td className="px-4 py-2.5 text-xs">{p.payment_method}</td>
                  <td className="px-4 py-2.5 text-xs font-medium">৳{Number(p.amount).toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-xs capitalize">{p.status}</td>
                  <td className="px-4 py-2.5 text-xs text-[var(--fg-muted)]">{new Date(p.paid_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

export default function AdminOrderDetailPage({ params }) {
  return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm" /></div>}><OrderDetailInner params={params} /></Suspense>;
}
