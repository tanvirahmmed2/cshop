'use client';

import { useEffect } from 'react';
import { printOrderSlip } from '@/lib/slips/orderSlip';
import { toast } from '@/components/ui/Toaster';

function money(val) {
  return `৳${Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parseAddress(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function UserOrderSlipModal({ order, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!order) return null;
  const addr = parseAddress(order.shipping_address_snapshot);
  const items = Array.isArray(order.items) ? order.items : [];
  const addrLine = addr
    ? [addr.address_line_1, addr.address_line_2, addr.state, addr.city, addr.postal_code, addr.country].filter(Boolean).join(', ')
    : '';
  const shippingCharge = Number(order.shipping_charge ?? order.delivery_charge ?? 0);

  function handlePrint() {
    const ok = printOrderSlip(order);
    if (!ok) toast.error('Popup blocked. Allow popups to print or download the PDF slip.');
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/80 p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="text-lg font-medium">Order Slip</h2>
            <p className="text-xs text-[var(--fg-muted)] font-mono">{order.order_number}</p>
            {order.branch_name ? <p className="text-xs text-[var(--fg-subtle)]">{order.branch_name}</p> : null}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handlePrint} className="magic-btn-primary text-xs cursor-pointer">
              Download PDF / Print
            </button>
            <button type="button" onClick={onClose} className="magic-btn-secondary text-xs cursor-pointer">
              Close
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded border border-[var(--border)] p-3 space-y-0.5 break-words">
            <p className="text-[var(--fg-subtle)] uppercase">Customer</p>
            <p className="font-medium text-sm">{addr?.recipient_name || order.customer_name_snapshot || 'Customer'}</p>
            <p className="text-[var(--fg-muted)]">{addr?.phone || order.customer_phone_snapshot || '—'}</p>
            {order.customer_email_snapshot ? <p className="text-[var(--fg-muted)]">{order.customer_email_snapshot}</p> : null}
            {addrLine ? <p className="text-[var(--fg-muted)]">{addrLine}</p> : null}
          </div>
          <div className="rounded border border-[var(--border)] p-3 space-y-0.5 break-words">
            <p className="text-[var(--fg-subtle)] uppercase">Order &amp; Courier Info</p>
            <p>Status: <span className="capitalize font-medium">{order.status_name || order.status_code}</span></p>
            <p>Payment: <span className="uppercase">{order.payment_method || 'cod'}</span> ({order.payment_status || 'unpaid'})</p>
            <p>Courier: <span className="capitalize">{order.courier_name || order.courier_provider || 'Standard'}</span></p>
            {order.courier_consignment_id ? <p className="font-mono">Consignment: {order.courier_consignment_id}</p> : null}
            {order.courier_tracking_code || order.tracking_number ? (
              <p className="font-mono">Tracking: {order.courier_tracking_code || order.tracking_number}</p>
            ) : null}
            <p>Date: {order.placed_at ? new Date(order.placed_at).toLocaleString() : '—'}</p>
          </div>
        </div>

        <div className="panel-table-wrap">
          <table className="panel-table text-xs">
            <thead>
              <tr>
                <th>Item</th>
                <th className="text-center">Qty</th>
                <th className="text-right">Price</th>
                <th className="text-right">Discount</th>
                <th className="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it, i) => (
                <tr key={it.id || i}>
                  <td>{it.product_name_snapshot || it.name}{it.variant_name_snapshot && it.variant_name_snapshot !== 'Default' ? ` — ${it.variant_name_snapshot}` : ''}</td>
                  <td className="text-center">{it.quantity}</td>
                  <td className="text-right">{money(it.unit_price)}</td>
                  <td className="text-right">{money(it.discount_amount || 0)}</td>
                  <td className="text-right">{money(it.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto max-w-xs space-y-1 text-xs">
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Subtotal</span><span>{money(order.subtotal ?? order.total_amount)}</span></div>
          {Number(order.discount_amount || 0) > 0 ? (
            <div className="flex justify-between">
              <span className="text-[var(--fg-muted)]">Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
              <span>-{money(order.discount_amount)}</span>
            </div>
          ) : null}
          {shippingCharge > 0 ? <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Delivery</span><span>{money(shippingCharge)}</span></div> : null}
          {Number(order.tax_amount || 0) > 0 ? <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Tax</span><span>{money(order.tax_amount)}</span></div> : null}
          <div className="flex justify-between border-t border-[var(--border)] pt-1.5 text-sm font-medium"><span>Total</span><span>{money(order.total_amount)}</span></div>
          <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Paid / Due</span><span>{money(order.paid_amount)} / {money(order.due_amount ?? Math.max(Number(order.total_amount || 0) - Number(order.paid_amount || 0), 0))}</span></div>
          {Number(order.change_amount || 0) > 0 ? <div className="flex justify-between"><span className="text-[var(--fg-muted)]">Change Returned</span><span>{money(order.change_amount)}</span></div> : null}
        </div>
      </div>
    </div>
  );
}
