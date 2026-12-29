'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function CustomerDetailInner({ params }) {
    const { id } = use(params);
    const [customer, setCustomer] = useState(null);
    const [form, setForm] = useState({ name: '', phone: '' });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/customers/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Customer not found.');
            return;
        }
        setCustomer(json.data);
        setForm({ name: json.data.name || '', phone: json.data.phone || '' });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/customers/${id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('Customer updated.');
        load();
    }
    if (error && !customer)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!customer)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{customer.name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{customer.phone} · Orders: {customer.total_orders}{customer.user_email ? ` · Linked user: ${customer.user_email}` : ''}</p>
        </div>
        <Link href="/admin/customers" className="magic-btn-secondary">Back</Link>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      {error ? <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}

      <form onSubmit={onSave} className="magic-card p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div><label className="block text-xs font-medium mb-1">Name</label><input className="input-style min-w-0" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required/></div>
        <div><label className="block text-xs font-medium mb-1">Phone</label><input className="input-style min-w-0" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required/></div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save</button>
      </form>

      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Paid</th><th className="px-4 py-3">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(customer.orders || []).length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--fg-muted)]">No orders yet.</td></tr> : (customer.orders || []).map((o) => (<tr key={o.id}><td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="underline">{o.order_number}</Link></td><td className="px-4 py-3">{o.channel}</td><td className="px-4 py-3">{o.status_name}</td><td className="px-4 py-3">৳{Number(o.total_amount).toFixed(2)}</td><td className="px-4 py-3">৳{Number(o.paid_amount).toFixed(2)}</td><td className="px-4 py-3">{new Date(o.placed_at).toLocaleDateString()}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function CustomerDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><CustomerDetailInner params={params}/></Suspense>;
}
