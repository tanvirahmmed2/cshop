'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function MgrOrderInner({ params }) {
    const { id } = use(params);
    const [order, setOrder] = useState(null);
    const [statuses, setStatuses] = useState([]);
    const [statusCode, setStatusCode] = useState('');
    const [notice, setNotice] = useState('');
    const load = useCallback(async () => {
        const r = await fetch(`/api/manager/orders/${id}`);
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) {
            setOrder(j.data);
            setStatuses(j.meta?.statuses || []);
            setStatusCode(j.data.status_code || '');
        }
    }, [id]);
    useEffect(() => { load(); }, [load]);
    if (!order)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="space-y-5 w-full">
      <div className="flex justify-between items-center"><h1 className="text-2xl font-semibold">Order {order.order_number}</h1><Link href="/manager/orders" className="magic-btn-secondary">Back</Link></div>
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <div className="magic-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div><p className="font-medium">{order.customer_name_snapshot}</p><p className="text-xs text-[var(--fg-muted)]">{order.customer_phone_snapshot} · Total: ৳{Number(order.total_amount).toFixed(2)}</p></div>
        <div className="flex gap-2">
          <select value={statusCode} onChange={(e) => setStatusCode(e.target.value)} className="input-style min-w-0 py-1.5 text-xs">{statuses.map((s) => <option key={s.id} value={s.code}>{s.name}</option>)}</select>
          <button type="button" onClick={async () => { const r = await fetch(`/api/manager/orders/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status_code: statusCode }) }); if (r.ok) {
        setNotice('Status updated.');
        load();
    } }} className="magic-btn-primary py-1.5 text-xs cursor-pointer">Update</button>
        </div>
      </div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Item</th><th className="px-4 py-3">SKU</th><th className="px-4 py-3">Qty</th><th className="px-4 py-3">Total</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{(order.items || []).map((it) => (<tr key={it.id}><td className="px-4 py-2.5">{it.product_name_snapshot} — {it.variant_name_snapshot}</td><td className="px-4 py-2.5 font-mono text-xs">{it.sku_snapshot}</td><td className="px-4 py-2.5">{it.quantity}</td><td className="px-4 py-2.5">৳{Number(it.line_total).toFixed(2)}</td></tr>))}</tbody>
        </table>
      </div>
    </div>);
}
export default function ManagerOrderDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><MgrOrderInner params={params}/></Suspense>;
}
