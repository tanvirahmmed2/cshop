'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function OrderDetailInner({ params }) {
    const { id } = use(params);
    const [order, setOrder] = useState(null);
    const [statuses, setStatuses] = useState([]);
    const [statusCode, setStatusCode] = useState('');
    const [paymentStatus, setPaymentStatus] = useState('');
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/orders/${id}`);
        const json = await res.json().catch(() => ({}));
        if (res.ok && json.ok) {
            setOrder(json.data);
            setStatuses(json.meta?.statuses || []);
            setStatusCode(json.data.status_code || '');
            setPaymentStatus(json.data.payment_status || '');
        }
        else
            setError(json.error || 'Order not found.');
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function saveStatus(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/orders/${id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status_code: statusCode, payment_status: paymentStatus }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('Order updated.');
        load();
    }
    if (error && !order)
        return <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>;
    if (!order)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="space-y-5 w-full">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Order {order.order_number}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{order.branch_name} · {order.channel} · {new Date(order.placed_at).toLocaleString()}</p>
        </div>
        <Link href="/admin/orders" className="magic-btn-secondary">Back to Orders</Link>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="magic-card p-4 text-sm space-y-1">
          <p className="text-xs uppercase text-[var(--fg-subtle)]">Customer</p>
          <p className="font-semibold">{order.customer_name_snapshot || 'Walk-in'}</p>
          <p>{order.customer_phone_snapshot || '—'}</p>
        </div>
        <div className="magic-card p-4 text-sm space-y-1">
          <p className="text-xs uppercase text-[var(--fg-subtle)]">Totals</p>
          <p>Total: <strong>৳{Number(order.total_amount).toFixed(2)}</strong></p>
          <p>Paid: ৳{Number(order.paid_amount).toFixed(2)} · Due: ৳{Number(order.due_amount).toFixed(2)}</p>
        </div>
        <form onSubmit={saveStatus} className="magic-card p-4 space-y-2">
          <select value={statusCode} onChange={(e) => setStatusCode(e.target.value)} className="input-style min-w-0 py-1.5 text-xs">
            {statuses.map((s) => <option key={s.id} value={s.code}>{s.name}</option>)}
          </select>
          <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} className="input-style min-w-0 py-1.5 text-xs">
            <option value="unpaid">unpaid</option>
            <option value="partial">partial</option>
            <option value="paid">paid</option>
            <option value="refunded">refunded</option>
          </select>
          <button type="submit" className="magic-btn-primary w-full py-1.5 text-xs cursor-pointer">Update Status</button>
        </form>
      </div>

      <div className="magic-card overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr><th className="px-4 py-3">Item</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Unit Price</th><th className="px-4 py-3">Line Total</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(order.items || []).map((it) => (<tr key={it.id}><td className="px-4 py-3">{it.product_name_snapshot} — {it.variant_name_snapshot}</td><td className="px-4 py-3 font-mono text-xs">{it.sku_snapshot}</td><td className="px-4 py-3">{it.quantity}</td><td className="px-4 py-3">৳{Number(it.unit_price).toFixed(2)}</td><td className="px-4 py-3 font-medium">৳{Number(it.line_total).toFixed(2)}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function AdminOrderDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><OrderDetailInner params={params}/></Suspense>;
}
