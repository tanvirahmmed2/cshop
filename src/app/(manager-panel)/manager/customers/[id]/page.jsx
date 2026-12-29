'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerCustomerInner({ params }) {
    const { id } = use(params);
    const [customer, setCustomer] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/customers/${id}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setCustomer(j.data);
            else
                setError(j?.error || 'Customer not found.');
        }).catch(() => setError('Failed to load customer.'));
    }, [id]);
    if (error)
        return <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!customer)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">{customer.name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{customer.phone} · Total Orders: {customer.total_orders}</p>
        </div>
        <Link href="/manager/customers" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(customer.orders || []).length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--fg-muted)]">No branch orders yet.</td></tr> : (customer.orders || []).map((o) => (<tr key={o.id}><td className="px-4 py-3"><Link href={`/manager/orders/${o.id}`} className="underline">{o.order_number}</Link></td><td className="px-4 py-3">{o.channel}</td><td className="px-4 py-3">{o.status_name}</td><td className="px-4 py-3">৳{Number(o.total_amount).toFixed(2)}</td><td className="px-4 py-3">৳{Number(o.paid_amount).toFixed(2)}</td><td className="px-4 py-3">{new Date(o.placed_at).toLocaleDateString()}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function ManagerCustomerDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerCustomerInner params={params}/></Suspense>;
}
