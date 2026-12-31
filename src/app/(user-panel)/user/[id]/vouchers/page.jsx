'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

function UserVouchersInner({ params }) {
  const { id } = use(params);
  const [vouchers, setVouchers] = useState([]);
  const [usages, setUsages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/user/vouchers')
      .then((r) => r.json().catch(() => ({})))
      .then((j) => {
        if (!active) return;
        if (j?.ok) {
          setVouchers(j.data || []);
          setUsages(j.usage_history || []);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function copyCode(code) {
    navigator.clipboard?.writeText(code)
      .then(() => toast.success(`Copied ${code}`))
      .catch(() => toast.error('Could not copy voucher code.'));
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">My Vouchers</h1>
          <p className="panel-subtitle">Active promo codes you can apply at checkout, plus your past redemptions.</p>
        </div>
        <span className="panel-badge">Available: {vouchers.length}</span>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>
      ) : vouchers.length === 0 ? (
        <div className="panel-card text-sm text-[var(--fg-muted)]">No active vouchers available right now.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {vouchers.map((v) => (
            <div key={v.id} className="magic-card p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-[var(--primary)]">{v.code}</span>
                  <span className="panel-badge">
                    {v.discount_type === 'percentage'
                      ? `${Number(v.discount_value)}% OFF`
                      : `৳${Number(v.discount_value).toFixed(0)} OFF`}
                  </span>
                </div>
                <p className="font-medium text-sm">{v.title}</p>
                {v.description ? <p className="text-xs text-[var(--fg-muted)]">{v.description}</p> : null}
                <div className="text-xs text-[var(--fg-subtle)] space-y-0.5 pt-1">
                  {Number(v.min_order_amount || 0) > 0 ? <p>Min order: ৳{Number(v.min_order_amount).toFixed(0)}</p> : null}
                  {Number(v.max_discount_amount || 0) > 0 ? <p>Max discount: ৳{Number(v.max_discount_amount).toFixed(0)}</p> : null}
                  {v.is_first_order_only ? <p>First order only</p> : null}
                  {v.expires_at ? <p>Expires: {new Date(v.expires_at).toLocaleDateString()}</p> : <p>No expiry</p>}
                  <p>Used by you: {v.my_uses || 0}{v.usage_limit_per_user ? ` / ${v.usage_limit_per_user}` : ''}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => copyCode(v.code)}
                className="magic-btn-secondary !py-1.5 text-xs cursor-pointer w-full"
              >
                Copy Code
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-medium text-base">Usage History</h2>
        <div className="panel-table-wrap">
          <table className="panel-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Order #</th>
                <th className="text-right">Discount Applied</th>
                <th>Used At</th>
              </tr>
            </thead>
            <tbody>
              {usages.length === 0 ? (
                <tr><td colSpan={4} className="panel-empty">You have not redeemed any vouchers yet.</td></tr>
              ) : usages.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono text-xs">{u.voucher_code || '—'}</td>
                  <td className="font-mono text-xs">
                    {u.order_id ? (
                      <Link href={`/user/${id}/orders/${u.order_id}`} className="text-[var(--primary)] hover:underline">
                        {u.order_number || u.order_id}
                      </Link>
                    ) : (u.order_number || '—')}
                  </td>
                  <td className="text-right text-sm font-medium text-[var(--primary)]">৳{Number(u.discount_applied || 0).toFixed(2)}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{new Date(u.used_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function UserVouchersPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <UserVouchersInner params={params} />
    </Suspense>
  );
}
