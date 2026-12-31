'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';

function UserDashboardInner({ params }) {
  const { id } = use(params);
  const [profile, setProfile] = useState(null);
  const [orders, setOrders] = useState([]);
  const [defaultAddress, setDefaultAddress] = useState(null);
  const [counts, setCounts] = useState({
    wishlist: 0,
    tickets: 0,
    addresses: 0,
    vouchers: 0,
    returns: 0,
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/user/settings').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/orders?limit=5').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/wishlist').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/tickets').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/addresses').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/vouchers').then((r) => r.json()).catch(() => ({})),
      fetch('/api/user/returns?limit=1').then((r) => r.json()).catch(() => ({})),
    ]).then(([p, o, w, t, a, v, ret]) => {
      if (p?.ok) setProfile(p.data);
      if (o?.ok) setOrders(o.data || []);
      const addrList = a?.ok ? (a.data || []) : [];
      setDefaultAddress(addrList.find((x) => x.is_default_shipping) || addrList[0] || null);
      setCounts({
        wishlist: w?.ok ? (w.data || []).length : 0,
        tickets: t?.ok ? (t.data || []).length : 0,
        addresses: addrList.length,
        vouchers: v?.ok ? (v.data || []).length : 0,
        returns: ret?.ok ? (ret.meta?.total ?? (ret.data || []).length) : 0,
      });
    });
  }, []);

  const base = `/user/${id}`;

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="panel-title">Welcome{profile?.full_name ? `, ${profile.full_name}` : ''}</h1>
          <p className="text-sm text-[var(--fg-muted)]">
            Overview of your account, orders, returns, vouchers, wishlist, and security.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/track-orders" className="magic-btn-secondary !py-1.5 !px-3 text-xs">Track Order</Link>
          <Link href="/products" className="magic-btn-primary !py-1.5 !px-3 text-xs">Shop Now</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="panel-card space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">Account Info</h2>
            <Link href={`${base}/settings`} className="text-xs text-[var(--primary)] hover:underline">Edit Profile</Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-base">{profile?.full_name || '—'}</p>
            {profile?.email_verified_at ? (
              <span className="panel-badge">Email Verified</span>
            ) : null}
          </div>
          <p className="text-xs text-[var(--fg-muted)]">{profile?.email || '—'}</p>
          <p className="text-xs text-[var(--fg-muted)]">Phone: {profile?.phone || 'Not added'}</p>
          <p className="text-xs text-[var(--fg-subtle)]">
            Member since: {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
          </p>
        </div>

        <div className="panel-card space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">Default Shipping Address</h2>
            <Link href={`${base}/addresses`} className="text-xs text-[var(--primary)] hover:underline">Manage</Link>
          </div>
          {defaultAddress ? (
            <div className="space-y-0.5 text-xs text-[var(--fg-muted)]">
              <p className="text-sm font-medium text-[var(--fg)]">
                {defaultAddress.recipient_name} <span className="panel-badge ml-1">{defaultAddress.label}</span>
              </p>
              <p>{defaultAddress.phone}</p>
              <p>
                {[defaultAddress.address_line_1, defaultAddress.address_line_2, defaultAddress.city, defaultAddress.postal_code]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--fg-muted)]">
              No saved address yet. <Link href={`${base}/addresses`} className="text-[var(--primary)] hover:underline">Add an address</Link>.
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link href={`${base}/orders`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Total Orders</p>
          <p className="panel-title text-[var(--primary)]">{profile?.total_orders ?? orders.length}</p>
        </Link>
        <Link href={`${base}/payments`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Total Spent</p>
          <p className="panel-title">৳{Number(profile?.total_spent || 0).toFixed(0)}</p>
        </Link>
        <div className="panel-card">
          <p className="text-xs text-[var(--fg-subtle)]">Loyalty Points</p>
          <p className="panel-title text-[var(--secondary-dark)] dark:text-[var(--secondary-light)]">
            {Number(profile?.loyalty_points || 0).toFixed(0)}
          </p>
        </div>
        <Link href={`${base}/returns`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Returns & Exchanges</p>
          <p className="panel-title">{counts.returns}</p>
        </Link>
        <Link href={`${base}/vouchers`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Available Vouchers</p>
          <p className="panel-title">{counts.vouchers}</p>
        </Link>
        <Link href={`${base}/wishlist`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Wishlist Items</p>
          <p className="panel-title">{counts.wishlist}</p>
        </Link>
        <Link href={`${base}/addresses`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Saved Addresses</p>
          <p className="panel-title">{counts.addresses}</p>
        </Link>
        <Link href={`${base}/tickets`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="text-xs text-[var(--fg-subtle)]">Support Tickets</p>
          <p className="panel-title">{counts.tickets}</p>
        </Link>
      </div>

      <div className="magic-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-medium">Recent Orders</h2>
          <Link href={`${base}/orders`} className="text-xs text-[var(--primary)] hover:underline">View all orders</Link>
        </div>
        {orders.length === 0 ? (
          <p className="text-sm text-[var(--fg-muted)]">
            You have no orders yet. <Link href="/products" className="text-[var(--primary)] hover:underline">Browse products</Link>.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="panel-table">
              <thead className="border-b border-[var(--border)] text-xs font-medium text-[var(--fg-muted)]">
                <tr>
                  <th className="py-2 pr-4">Order #</th>
                  <th className="py-2 pr-4">Channel</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Total</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-2 pr-4 font-mono text-xs">
                      <Link href={`${base}/orders/${o.id}`} className="text-[var(--primary)] hover:underline">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="py-2 pr-4 capitalize text-xs">{o.channel}</td>
                    <td className="py-2 pr-4 capitalize text-xs">{o.status_name || o.status_code}</td>
                    <td className="py-2 pr-4 font-medium">৳{Number(o.total_amount).toFixed(2)}</td>
                    <td className="py-2 text-xs text-[var(--fg-muted)]">{new Date(o.placed_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <Link href={`${base}/security`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="font-medium text-sm">Security & Sessions</p>
          <p className="text-[var(--fg-muted)] mt-0.5">Manage active devices and sign-in history.</p>
        </Link>
        <Link href={`${base}/activity`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="font-medium text-sm">Activity Log</p>
          <p className="text-[var(--fg-muted)] mt-0.5">Review recent actions performed on your account.</p>
        </Link>
        <Link href={`${base}/review`} className="panel-card hover:border-[var(--primary)] transition-colors">
          <p className="font-medium text-sm">My Reviews</p>
          <p className="text-[var(--fg-muted)] mt-0.5">Rate and manage feedback on purchased products.</p>
        </Link>
      </div>
    </div>
  );
}

export default function UserDashboardPage({ params }) {
  return (
    <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm" /></div>}>
      <UserDashboardInner params={params} />
    </Suspense>
  );
}
