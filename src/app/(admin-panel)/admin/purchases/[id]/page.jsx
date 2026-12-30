'use client';

import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';
import { printPurchaseSlip } from '@/lib/slips/purchaseSlip';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function PurchaseDetailInner({ params }) {
  const { id } = use(params);
  const [purchase, setPurchase] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/purchases/${id}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.data) {
        setPurchase(json.data);
        setError('');
      } else {
        setError(json.error || 'Purchase not found.');
      }
    } catch {
      setError('Network error while loading purchase.');
      toast.error('Network error.');
    }
  }, [id]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (error && !purchase) {
    return (
      <div className="panel-page">
        <div className="panel-alert-error">{error}</div>
        <Link href="/admin/purchases" className="magic-btn-secondary w-fit">Back to Purchases</Link>
      </div>
    );
  }

  if (!purchase) {
    return <div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>;
  }

  const items = Array.isArray(purchase.items) ? purchase.items : [];

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Purchase {purchase.purchase_number}</h1>
          <p className="panel-subtitle">
            {purchase.branch_name || '—'} · {purchase.purchase_date ? String(purchase.purchase_date).slice(0, 10) : '—'}
            {purchase.reference_no ? ` · Ref: ${purchase.reference_no}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => printPurchaseSlip(purchase)}
            className="magic-btn-primary text-xs cursor-pointer"
          >
            Print Purchase Slip
          </button>
          <Link href="/admin/purchases" className="magic-btn-secondary text-xs">
            Back to Purchases
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="panel-card space-y-1 text-sm">
          <p className="text-xs text-[var(--fg-subtle)] uppercase">Supplier</p>
          <p className="font-medium">{purchase.supplier_name || '—'}</p>
          <p className="text-xs text-[var(--fg-muted)]">{purchase.supplier_phone || '—'}</p>
        </div>

        <div className="panel-card space-y-1 text-sm">
          <p className="text-xs text-[var(--fg-subtle)] uppercase">Status</p>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            <span className="panel-badge capitalize">{purchase.status_name || purchase.status_code || '—'}</span>
            <span className="panel-badge capitalize">{String(purchase.payment_status || '—').replace(/_/g, ' ')}</span>
          </div>
          {purchase.notes ? <p className="text-xs text-[var(--fg-muted)] pt-1">{purchase.notes}</p> : null}
        </div>

        <div className="panel-card space-y-1 text-sm">
          <p className="text-xs text-[var(--fg-subtle)] uppercase">Totals</p>
          <p className="font-medium text-base text-[var(--primary)]">{fmtMoney(purchase.total_amount)}</p>
          <p className="text-xs text-[var(--fg-muted)]">
            Paid: {fmtMoney(purchase.paid_amount)} · Due: {fmtMoney(purchase.due_amount)}
          </p>
        </div>
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Product</th>
              <th>Barcode</th>
              <th className="text-center">Qty</th>
              <th className="text-right">Unit Cost</th>
              <th className="text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {items.length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No items in this purchase.</td></tr>
            ) : items.map((it, idx) => (
              <tr key={it.id || idx}>
                <td className="text-xs text-[var(--fg-muted)]">{idx + 1}</td>
                <td>
                  <p className="font-medium text-sm">{it.product_name || 'Product'}</p>
                  {it.variant_name && it.variant_name !== 'Default' ? (
                    <p className="text-xs text-[var(--fg-muted)]">{it.variant_name}</p>
                  ) : null}
                </td>
                <td className="font-mono text-xs">{it.barcode || '—'}</td>
                <td className="text-center text-xs">{it.quantity ?? 0}</td>
                <td className="text-right text-xs">{fmtMoney(it.unit_cost)}</td>
                <td className="text-right text-xs font-medium">{fmtMoney(it.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel-card ml-auto w-full max-w-xs space-y-1.5 text-sm">
        <div className="flex justify-between text-[var(--fg-muted)]">
          <span>Subtotal</span>
          <span>{fmtMoney(purchase.subtotal ?? purchase.total_amount)}</span>
        </div>
        {Number(purchase.discount_amount || 0) > 0 ? (
          <div className="flex justify-between text-[var(--fg-muted)]">
            <span>Discount</span>
            <span>-{fmtMoney(purchase.discount_amount)}</span>
          </div>
        ) : null}
        {Number(purchase.tax_amount || 0) > 0 ? (
          <div className="flex justify-between text-[var(--fg-muted)]">
            <span>Tax</span>
            <span>{fmtMoney(purchase.tax_amount)}</span>
          </div>
        ) : null}
        {Number(purchase.shipping_cost || 0) > 0 ? (
          <div className="flex justify-between text-[var(--fg-muted)]">
            <span>Shipping</span>
            <span>{fmtMoney(purchase.shipping_cost)}</span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-[var(--border)] pt-2 font-medium">
          <span>Total</span>
          <span>{fmtMoney(purchase.total_amount)}</span>
        </div>
        <div className="flex justify-between text-xs text-[var(--fg-muted)]">
          <span>Paid</span>
          <span>{fmtMoney(purchase.paid_amount)}</span>
        </div>
        <div className="flex justify-between text-xs text-[var(--fg-muted)]">
          <span>Due</span>
          <span>{fmtMoney(purchase.due_amount)}</span>
        </div>
      </div>
    </div>
  );
}

export default function AdminPurchaseDetailPage({ params }) {
  return (
    <Suspense fallback={<div className="py-12 flex justify-center"><span className="loader loader-sm" /></div>}>
      <PurchaseDetailInner params={params} />
    </Suspense>
  );
}
