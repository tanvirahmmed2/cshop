'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function UserDashboardInner({ params }) {
    const { id } = use(params);
    const [profile, setProfile] = useState(null);
    const [orders, setOrders] = useState([]);
    const [wishlistCount, setWishlistCount] = useState(0);
    const [ticketsCount, setTicketsCount] = useState(0);
    useEffect(() => {
        Promise.all([
            fetch('/api/user/settings').then((r) => r.json()).catch(() => ({})),
            fetch('/api/user/orders?limit=5').then((r) => r.json()).catch(() => ({})),
            fetch('/api/user/wishlist').then((r) => r.json()).catch(() => ({})),
            fetch('/api/user/tickets').then((r) => r.json()).catch(() => ({})),
        ]).then(([p, o, w, t]) => {
            if (p?.ok)
                setProfile(p.data);
            if (o?.ok)
                setOrders(o.data || []);
            if (w?.ok)
                setWishlistCount((w.data || []).length);
            if (t?.ok)
                setTicketsCount((t.data || []).length);
        });
    }, []);
    const base = `/user/${id}`;
    return (<div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Welcome{profile?.full_name ? `, ${profile.full_name}` : ''}</h1>
        <p className="text-sm text-[var(--fg-muted)]">Overview of your orders, wishlist, loyalty points, and support tickets.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Total Orders</p><p className="text-2xl font-bold text-[var(--primary)]">{profile?.total_orders ?? orders.length}</p></div>
        <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Loyalty Points</p><p className="text-2xl font-bold text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">{Number(profile?.loyalty_points || 0).toFixed(0)}</p></div>
        <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Wishlist Items</p><p className="text-2xl font-bold">{wishlistCount}</p></div>
        <div className="magic-card p-4"><p className="text-xs text-[var(--fg-subtle)]">Support Tickets</p><p className="text-2xl font-bold">{ticketsCount}</p></div>
      </div>

      <div className="magic-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Recent Orders</h2>
          <Link href={`${base}/orders`} className="text-xs text-[var(--primary)] hover:underline">View all orders</Link>
        </div>
        {orders.length === 0 ? (<p className="text-sm text-[var(--fg-muted)]">You have no orders yet. <Link href="/products" className="text-[var(--primary)] hover:underline">Browse products</Link>.</p>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border)] text-xs uppercase text-[var(--fg-muted)]"><tr><th className="py-2 pr-4">Order #</th><th className="py-2 pr-4">Channel</th><th className="py-2 pr-4">Status</th><th className="py-2 pr-4">Total</th><th className="py-2">Date</th></tr></thead>
              <tbody className="divide-y divide-[var(--border)]">{orders.map((o) => (<tr key={o.id}><td className="py-2 pr-4 font-mono text-xs">{o.order_number}</td><td className="py-2 pr-4 capitalize text-xs">{o.channel}</td><td className="py-2 pr-4 capitalize text-xs">{o.status_name || o.status_code}</td><td className="py-2 pr-4 font-medium">৳{Number(o.total_amount).toFixed(2)}</td><td className="py-2 text-xs text-[var(--fg-muted)]">{new Date(o.placed_at).toLocaleDateString()}</td></tr>))}</tbody>
            </table>
          </div>)}
      </div>
    </div>);
}
export default function UserDashboardPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><UserDashboardInner params={params}/></Suspense>;
}
