'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerUserInner({ params }) {
    const { id } = use(params);
    const [user, setUser] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/users/${id}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setUser(j.data);
            else
                setError(j?.error || 'User not found.');
        }).catch(() => setError('Failed to load user.'));
    }, [id]);
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!user)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-[var(--fg)]">{user.full_name}</h1><p className="text-sm text-[var(--fg-muted)]">{user.email || '—'} · {user.phone || '—'} · Spent: ৳{Number(user.total_spent || 0).toFixed(2)}</p></div>
        <Link href="/manager/users" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(user.orders || []).length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--fg-muted)]">No branch orders yet.</td></tr> : (user.orders || []).map((o) => (<tr key={o.id}><td className="px-4 py-3"><Link href={`/manager/orders/${o.id}`} className="underline">{o.order_number}</Link></td><td className="px-4 py-3">{o.channel}</td><td className="px-4 py-3">{o.status_name}</td><td className="px-4 py-3">৳{Number(o.total_amount).toFixed(2)}</td><td className="px-4 py-3">{o.payment_status}</td><td className="px-4 py-3">{new Date(o.placed_at).toLocaleDateString()}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function ManagerUserDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerUserInner params={params}/></Suspense>;
}
