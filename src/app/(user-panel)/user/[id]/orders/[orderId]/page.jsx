'use client';

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

function OrderDetailInner({ params }) {
  const { id, orderId } = use(params);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`/api/user/orders/${orderId}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok && j.ok, data: j.data, error: j.error })))
      .then((res) => {
        if (!active) return;
        if (res.ok && res.data) setOrder(res.data);
        else setError(res.error || 'Order not found.');
      })
      .catch(() => { if (active) setError('Failed to load order details.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [orderId]);

  if (loading) {
    return <div className="py-16 flex justify-center"><span className="loader loader-md" /></div>;
  }

  if (error || !order) {
    return (
      <div className="panel-page">
        <div className="panel-alert-error">{error || 'Order not found.'}</div>
        <Link href={`/user/${id}/orders`} className="magic-btn-secondary w-fit">Back to Orders</Link>
      </div>
    );
  }

  const shipping = order.shipping_address_snapshot && typeof order.shipping_address_snapshot === 'object'
    ? order.shipping_address_snapshot
    : null;

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <Link href={`/user/${id}/orders`} className="text-xs text-[var(--primary)] hover:underline">
            &larr; Back to Orders
          </Link>
          <h1 className="panel-title mt-1 font-mono">{order.order_number}</h1>
          <p className="panel-subtitle">
            Placed on {new Date(order.placed_at).toLocaleString()} &middot; Channel: <span className="capitalize">{order.channel}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="panel-badge capitalize">{order.status_name || order.status_code}</span>
          <button
            type="button"
            onClick={() => {
              try {
                printOrderSlip(order);
              } catch {
                toast.error('Could not open print view.');
              }
            }}
            className="magic-btn-primary !py-1.5 !px-3 text-xs cursor-pointer"
          >
            Print / Download Slip
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="panel-card space-y-1.5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Customer & Shipping</h2>
          <p className="text-sm font-medium">{order.customer_name_snapshot || 'Customer'}</p>
          {order.customer_phone_snapshot ? <p className="text-xs text-[var(--fg-muted)]">{order.customer_phone_snapshot}</p> : null}
          {order.customer_email_snapshot ? <p className="text-xs text-[var(--fg-muted)]">{order.customer_email_snapshot}</p> : null}
          {shipping ? (
            <p className="text-xs text-[var(--fg-muted)] pt-1">
              {[shipping.address_line_1, shipping.address_line_2, shipping.city, shipping.state, shipping.postal_code, shipping.country]
                .filter(Boolean)
                .join(', ')}
            </p>
          ) : (
            <p className="text-xs text-[var(--fg-subtle)] pt-1">No shipping address recorded.</p>
          )}
        </div>

        <div className="panel-card space-y-1.5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Payment Summary</h2>
          <p className="text-sm">Method: <span className="font-medium capitalize">{order.payment_method || 'N/A'}</span></p>
          <p className="text-sm">Status: <span className="panel-badge capitalize">{order.payment_status || 'pending'}</span></p>
          <p className="text-xs text-[var(--fg-muted)] pt-1">
            Paid: ৳{Number(order.paid_amount || 0).toFixed(2)} &middot; Due: ৳{Number(order.due_amount || 0).toFixed(2)}
          </p>
          {Number(order.change_amount || 0) > 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">Change Returned: ৳{Number(order.change_amount).toFixed(2)}</p>
          ) : null}
        </div>

        <div className="panel-card space-y-1.5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--fg-subtle)]">Courier & Tracking</h2>
          <p className="text-sm">Courier: <span className="font-medium capitalize">{order.courier_name || order.courier_provider || 'Not dispatched'}</span></p>
          {order.courier_consignment_id ? (
            <p className="text-xs font-mono text-[var(--fg-muted)]">Consignment: {order.courier_consignment_id}</p>
          ) : null}
          {order.courier_tracking_code || order.tracking_number ? (
            <p className="text-xs font-mono text-[var(--fg-muted)]">Tracking: {order.courier_tracking_code || order.tracking_number}</p>
          ) : null}
        </div>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Variant</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Unit Price</th>
              <th className="text-right">Discount</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {(order.items || []).length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No items found for this order.</td></tr>
            ) : (order.items || []).map((item) => (
              <tr key={item.id}>
                <td className="font-medium text-sm">{item.product_name_snapshot || 'Product'}</td>
                <td className="text-xs text-[var(--fg-muted)]">{item.variant_name_snapshot && item.variant_name_snapshot !== 'Default' ? item.variant_name_snapshot : '—'}</td>
                <td className="text-right text-sm">{item.quantity}</td>
                <td className="text-right text-sm">৳{Number(item.unit_price || 0).toFixed(2)}</td>
                <td className="text-right text-xs text-[var(--fg-muted)]">৳{Number(item.discount_amount || 0).toFixed(2)}</td>
                <td className="text-right font-medium text-sm">৳{Number(item.line_total || 0).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end">
        <div className="panel-card w-full sm:w-80 space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Subtotal</span><span>৳{Number(order.subtotal || 0).toFixed(2)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Discount</span><span>-৳{Number(order.discount_amount || 0).toFixed(2)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Tax</span><span>৳{Number(order.tax_amount || 0).toFixed(2)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Shipping</span><span>৳{Number(order.shipping_charge || 0).toFixed(2)}</span></div>
          <div className="flex justify-between border-t border-[var(--border)] pt-2 font-semibold text-base">
            <span>Total</span>
            <span className="text-[var(--primary)]">৳{Number(order.total_amount || 0).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function UserOrderDetailPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <OrderDetailInner params={params} />
    </Suspense>
  );
}
