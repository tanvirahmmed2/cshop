'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function DashboardPage() {
  const [orders, setOrders] = useState([]);
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    fetch('/api/manager-auth/signin').then((r) => r.json()).then((j) => j?.ok && setProfile(j.data)).catch(() => {});
    fetch('/api/manager/orders?limit=8').then((r) => r.json()).then((j) => j?.ok && setOrders(j.data || [])).catch(() => {});
  }, []);
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Welcome{profile?.full_name ? `, ${profile.full_name}` : ''}</h1>
          <p className="text-sm text-[var(--fg-muted)]">Overview for the manager panel.</p>
        </div>
        <Link href="/manager/sale" className="magic-btn-primary">New POS Sale</Link>
      </div>
      <div className="magic-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Recent Orders</h2>
        {orders.length === 0 ? <p className="text-sm text-[var(--fg-muted)]">No recent orders.</p> : (
          <div className="divide-y divide-[var(--border)]">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium">{o.order_number}</span>
                <span className="magic-pill">{o.payment_status}</span>
                <span className="font-semibold">৳{Number(o.total_amount || 0).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

