'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function UserDetailInner({ params }) {
    const { id } = use(params);
    const [user, setUser] = useState(null);
    const [form, setForm] = useState({ full_name: '', phone: '', loyalty_points: 0, is_active: true, is_locked: false });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/users/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'User not found.');
            return;
        }
        setUser(json.data);
        setForm({ full_name: json.data.full_name || '', phone: json.data.phone || '', loyalty_points: Number(json.data.loyalty_points || 0), is_active: Boolean(json.data.is_active), is_locked: Boolean(json.data.is_locked) });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/users/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('User updated.');
        load();
    }
    if (error && !user)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!user)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{user.full_name}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{user.email || '—'} · {user.phone || '—'} · Spent: ৳{Number(user.total_spent || 0).toFixed(2)}</p>
        </div>
        <Link href="/admin/users" className="magic-btn-secondary">Back</Link>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div><label className="block text-xs font-medium mb-1">Full Name</label><input className="input-style min-w-0" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required/></div>
          <div><label className="block text-xs font-medium mb-1">Phone</label><input className="input-style min-w-0" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Loyalty Points</label><input type="number" step="0.01" className="input-style min-w-0" value={form.loyalty_points} onChange={(e) => setForm({ ...form, loyalty_points: Number(e.target.value) })}/></div>
        </div>
        <div className="flex gap-6 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/> Active</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_locked} onChange={(e) => setForm({ ...form, is_locked: e.target.checked })}/> Locked</label>
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Changes</button>
      </form>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
            <tr><th className="px-4 py-3">Order</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {(user.orders || []).length === 0 ? <tr><td colSpan={6} className="px-4 py-6 text-center text-[var(--fg-muted)]">No orders yet.</td></tr> : (user.orders || []).map((o) => (<tr key={o.id}><td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="underline">{o.order_number}</Link></td><td className="px-4 py-3">{o.channel}</td><td className="px-4 py-3">{o.status_name}</td><td className="px-4 py-3">৳{Number(o.total_amount).toFixed(2)}</td><td className="px-4 py-3">{o.payment_status}</td><td className="px-4 py-3">{new Date(o.placed_at).toLocaleDateString()}</td></tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function UserDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><UserDetailInner params={params}/></Suspense>;
}
