'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { BiPackage } from 'react-icons/bi';
import { printOrderSlip } from '@/lib/slips/orderSlip';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function SalePage() {
  const [q, setQ] = useState('');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('0000000000');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [modalError, setModalError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/manager/sale?q=${encodeURIComponent(q)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setProducts(json.data || []);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(loadProducts, 200);
    return () => clearTimeout(t);
  }, [loadProducts]);

  function addItem(p) {
    const label = `${p.product_name}${p.variant_name && p.variant_name !== 'Default' ? ` (${p.variant_name})` : ''}`;
    const available = Math.max(0, Number(p.available_stock || 0));
    if (available <= 0) {
      setMessage({ type: 'error', text: `${label} is out of stock.` });
      return;
    }
    const existing = cart.find((i) => i.variant_id === p.variant_id);
    if (existing && existing.quantity >= available) {
      setMessage({ type: 'error', text: `Only ${available} available in stock for ${label}.` });
      return;
    }
    setMessage(null);
    const sellingPrice = Number(p.selling_price || 0);
    const finalPrice = p.final_price !== undefined ? Number(p.final_price) : sellingPrice;
    const discAmt = Number(p.discount_amount || Math.max(sellingPrice - finalPrice, 0));
    setCart((prev) => {
      const ex = prev.find((i) => i.variant_id === p.variant_id);
      if (ex) {
        return prev.map((i) =>
          i.variant_id === p.variant_id
            ? { ...i, available_stock: available, quantity: Math.min(i.quantity + 1, available) }
            : i
        );
      }
      return [
        ...prev,
        {
          variant_id: p.variant_id,
          name: label,
          barcode: p.barcode || '',
          selling_price: sellingPrice,
          unit_discount: discAmt,
          unit_price: finalPrice,
          available_stock: available,
          quantity: 1,
        },
      ];
    });
  }

  function setQty(id, qty) {
    const target = cart.find((i) => i.variant_id === id);
    if (!target) return;
    const raw = Math.floor(Number(qty || 0));
    if (raw <= 0) {
      setCart((prev) => prev.filter((i) => i.variant_id !== id));
      return;
    }
    const liveProduct = products.find((p) => p.variant_id === id);
    const maxAvail = liveProduct ? Math.max(0, Number(liveProduct.available_stock || 0)) : Math.max(0, Number(target.available_stock || 0));
    if (maxAvail <= 0) {
      setMessage({ type: 'error', text: `${target.name} is out of stock.` });
      setCart((prev) => prev.filter((i) => i.variant_id !== id));
      return;
    }
    if (raw > maxAvail) {
      setMessage({ type: 'error', text: `Only ${maxAvail} available in stock for ${target.name}.` });
      setCart((prev) => prev.map((i) => (i.variant_id === id ? { ...i, available_stock: maxAvail, quantity: maxAvail } : i)));
      return;
    }
    setMessage(null);
    setCart((prev) => prev.map((i) => (i.variant_id === id ? { ...i, available_stock: maxAvail, quantity: raw } : i)));
  }

  const subtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const total = Number(Math.max(subtotal - Number(discount || 0), 0).toFixed(2));
  const hasPaidInput = paidAmount !== '' && Number.isFinite(Number(paidAmount));
  const paidNum = hasPaidInput ? Number(paidAmount) : 0;
  const isPaymentShort = !hasPaidInput || paidNum < total;
  const returnAmount = hasPaidInput && paidNum >= total ? Number((paidNum - total).toFixed(2)) : 0;
  const shortAmount = Number(Math.max(total - paidNum, 0).toFixed(2));

  useEffect(() => {
    if (!confirmOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !submitting) {
        setConfirmOpen(false);
        setModalError('');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmOpen, submitting]);

  function openConfirmModal() {
    if (cart.length === 0) return setMessage({ type: 'error', text: 'Add at least one item.' });
    for (const item of cart) {
      const liveProduct = products.find((p) => p.variant_id === item.variant_id);
      const maxAvail = liveProduct ? Math.max(0, Number(liveProduct.available_stock || 0)) : Math.max(0, Number(item.available_stock || 0));
      if (maxAvail <= 0 || item.quantity > maxAvail) {
        return setMessage({ type: 'error', text: `Insufficient stock for ${item.name} (available: ${maxAvail}).` });
      }
    }
    setMessage(null);
    setModalError('');
    setPaidAmount('');
    setConfirmOpen(true);
  }

  async function checkout(e) {
    if (e?.preventDefault) e.preventDefault();
    if (cart.length === 0) {
      setModalError('Add at least one item.');
      return;
    }
    if (isPaymentShort) {
      setModalError(`Paid amount is less than required total (${fmtMoney(total)}).`);
      return;
    }
    for (const item of cart) {
      const liveProduct = products.find((p) => p.variant_id === item.variant_id);
      const maxAvail = liveProduct ? Math.max(0, Number(liveProduct.available_stock || 0)) : Math.max(0, Number(item.available_stock || 0));
      if (maxAvail <= 0 || item.quantity > maxAvail) {
        setModalError(`Insufficient stock for ${item.name} (available: ${maxAvail}).`);
        return;
      }
    }
    setSubmitting(true);
    setModalError('');
    setMessage(null);
    try {
      const res = await fetch('/api/manager/sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName || 'Walk-in Customer',
          customer_phone: customerPhone || '0000000000',
          payment_method: paymentMethod,
          discount_amount: Number(discount || 0),
          paid_amount: paidNum,
          items: cart.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setModalError(json.error || 'Checkout failed.');
        return;
      }
      const soldItems = cart.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        selling_price: i.selling_price,
        unit_discount: i.unit_discount * i.quantity,
        line_total: i.unit_price * i.quantity,
      }));
      const receiptData = {
        ...json.data,
        items: soldItems,
        subtotal,
        discount_amount: Number(discount || 0),
        customer_name_snapshot: json.data.customer?.name || customerName || 'Walk-in Customer',
        customer_phone_snapshot: json.data.customer?.phone || customerPhone || '—',
        payment_method: paymentMethod,
        received_amount: json.data.received_amount ?? paidNum,
        change_amount: json.data.change_amount ?? returnAmount,
      };
      setReceipt(receiptData);
      setCart([]);
      setDiscount(0);
      setPaidAmount('');
      setConfirmOpen(false);
      setModalError('');
      setMessage({
        type: 'success',
        text: `Sale ${json.data.order_number} completed. Return: ${fmtMoney(receiptData.change_amount)}.`,
      });
      printOrderSlip(receiptData, { thermal: true });
      loadProducts();
    } catch {
      setModalError('Network error.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="panel-title">POS Billing</h1>
        <p className="text-sm text-[var(--fg-muted)]">Scan barcode or search product to create an offline sale.</p>
      </div>
      {message ? (
        <div className={`rounded-md border px-4 py-2.5 text-sm ${message.type === 'success' ? 'border-[var(--border)] text-emerald-800 dark:text-emerald-300' : 'border-[var(--border)] text-rose-800 dark:text-rose-300'}`}>
          {message.text}
        </div>
      ) : null}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product or barcode..."
            className="input-style"
          />
          <div className="panel-table-wrap">
            <table className="panel-table">
              <thead>
                <tr>
                  <th className="w-14">Image</th>
                  <th>Product</th>
                  <th className="text-right">Avail.</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Discount</th>
                  <th className="text-right">Price − Disc.</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="panel-empty">No POS items found.</td>
                  </tr>
                ) : products.map((p) => {
                  const orig = Number(p.selling_price || 0);
                  const discAmt = Number(p.discount_amount || 0);
                  const finalP = p.final_price !== undefined ? Number(p.final_price) : Math.max(orig - discAmt, 0);
                  const stock = Number(p.available_stock || 0);
                  const inCart = cart.find((i) => i.variant_id === p.variant_id);
                  const outOfStock = stock <= 0;
                  const atMax = Boolean(inCart && inCart.quantity >= stock);
                  const isPct = p.discount_type === 'percentage' && Number(p.discount || 0) > 0;
                  return (
                    <tr
                      key={p.variant_id}
                      onClick={() => addItem(p)}
                      className={`${
                        outOfStock
                          ? 'opacity-50 cursor-not-allowed'
                          : atMax
                            ? 'cursor-not-allowed bg-[var(--primary)]/5'
                            : 'cursor-pointer hover:bg-[var(--bg-subtle,rgba(0,0,0,0.03))] dark:hover:bg-white/5'
                      } ${inCart && !atMax ? 'bg-[var(--primary)]/5' : ''}`}
                    >
                      <td>
                        {p.image_url ? (
                          <Image
                            src={p.image_url}
                            alt={p.product_name || 'Product'}
                            width={40}
                            height={40}
                            unoptimized
                            className="w-10 h-10 rounded object-cover border border-[var(--border)] bg-[var(--bg)]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--fg-subtle)]">
                            <BiPackage className="text-lg" />
                          </div>
                        )}
                      </td>
                      <td className="min-w-[160px]">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-[var(--fg)]">
                            {p.product_name}
                            {p.variant_name && p.variant_name !== 'Default' ? ` · ${p.variant_name}` : ''}
                          </span>
                          {inCart ? <span className="panel-badge shrink-0">{inCart.quantity}×</span> : null}
                        </div>
                        <p className="text-[11px] text-[var(--fg-subtle)] font-mono">{p.barcode || '—'}</p>
                      </td>
                      <td className={`text-right text-sm tabular-nums ${outOfStock ? 'text-rose-600' : 'text-[var(--fg)]'}`}>
                        {stock}
                        {outOfStock ? <span className="block text-[10px]">Out</span> : null}
                      </td>
                      <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">
                        {fmtMoney(orig)}
                      </td>
                      <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">
                        {discAmt > 0 ? (
                          <span>
                            {fmtMoney(discAmt)}
                            {isPct ? <span className="block text-[10px] text-[var(--fg-subtle)]">({Number(p.discount)}%)</span> : null}
                          </span>
                        ) : '—'}
                      </td>
                      <td className="text-right text-sm font-medium tabular-nums text-[var(--primary)]">
                        {fmtMoney(finalP)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="magic-card p-4 space-y-4 h-fit lg:sticky lg:top-6">
          <h2 className="font-medium border-b border-[var(--border)] pb-2">Bill Summary</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {cart.length === 0 ? <p className="text-xs text-[var(--fg-muted)] py-4 text-center">Cart is empty.</p> : cart.map((i) => {
              const liveProduct = products.find((p) => p.variant_id === i.variant_id);
              const maxAvail = liveProduct ? Math.max(0, Number(liveProduct.available_stock || 0)) : Math.max(0, Number(i.available_stock || 0));
              const atMax = i.quantity >= maxAvail;
              return (
              <div key={i.variant_id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{i.name}</p>
                  <p className="text-xs text-[var(--fg-subtle)]">৳{i.unit_price} × {i.quantity} · Stock: {maxAvail}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setQty(i.variant_id, i.quantity - 1)} className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer">−</button>
                  <span className="w-6 text-center text-xs">{i.quantity}</span>
                  <button
                    type="button"
                    disabled={atMax}
                    onClick={() => setQty(i.variant_id, i.quantity + 1)}
                    className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    +
                  </button>
                </div>
              </div>
              );
            })}
          </div>
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="input-style" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Customer phone" className="input-style" />
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-style">
              <option value="cash">Cash</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option>
            </select>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(Math.max(0, Number(e.target.value || 0)))}
              placeholder="Extra discount (৳)"
              className="input-style min-w-0"
            />
          </div>
          <div className="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex justify-between text-[var(--fg-muted)]"><span>Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
            <div className="flex justify-between font-medium text-base"><span>Total</span><span className="text-[var(--primary)]">{fmtMoney(total)}</span></div>
          </div>
          <button
            type="button"
            onClick={openConfirmModal}
            disabled={submitting || cart.length === 0}
            className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-50"
          >
            Confirm Sale
          </button>
          {receipt ? (
            <div className="rounded-md border border-[var(--border)] p-3 text-xs space-y-2">
              <p className="font-medium text-[var(--secondary)]">Invoice: {receipt.order_number}</p>
              <p>Total: {fmtMoney(receipt.total_amount)} | Paid: {fmtMoney(receipt.received_amount ?? receipt.paid_amount)}</p>
              <p>Return: {fmtMoney(receipt.change_amount || 0)}</p>
              <button type="button" onClick={() => printOrderSlip(receipt, { thermal: true })} className="magic-btn-secondary w-full !py-1.5 text-xs cursor-pointer">
                Reprint Order Slip
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => { if (!submitting) { setConfirmOpen(false); setModalError(''); } }}
        >
          <form
            onSubmit={checkout}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-[var(--border)] bg-[var(--bg)] p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
              <div>
                <h2 className="text-lg font-medium text-[var(--fg)]">Confirm Payment</h2>
                <p className="text-xs text-[var(--fg-muted)]">
                  {cart.reduce((s, i) => s + i.quantity, 0)} item(s) · {customerName || 'Walk-in Customer'}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => { setConfirmOpen(false); setModalError(''); }}
                className="text-xl leading-none text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                aria-label="Close popup"
              >
                ×
              </button>
            </div>

            <div className="rounded-md border border-[var(--border)] p-3 space-y-1 text-sm">
              <div className="flex justify-between text-[var(--fg-muted)]">
                <span>Subtotal</span>
                <span>{fmtMoney(subtotal)}</span>
              </div>
              {Number(discount || 0) > 0 ? (
                <div className="flex justify-between text-[var(--fg-muted)]">
                  <span>Discount</span>
                  <span>−{fmtMoney(discount)}</span>
                </div>
              ) : null}
              <div className="flex justify-between items-baseline pt-1 border-t border-[var(--border)]">
                <span className="font-medium text-[var(--fg)]">Total Payable</span>
                <span className="text-2xl font-medium tabular-nums text-[var(--primary)]">{fmtMoney(total)}</span>
              </div>
            </div>

            {modalError ? (
              <div className="rounded-md border border-[var(--border)] px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                {modalError}
              </div>
            ) : null}

            <div className="space-y-3">
              <div>
                <label className="panel-label">Payment method</label>
                <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-style">
                  <option value="cash">Cash</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label htmlFor="pos-paid-input" className="panel-label">Customer paid amount (৳)</label>
                <input
                  id="pos-paid-input"
                  type="number"
                  min="0"
                  step="0.01"
                  autoFocus
                  required
                  value={paidAmount}
                  onChange={(e) => { setPaidAmount(e.target.value); setModalError(''); }}
                  placeholder={`Minimum ${total.toFixed(2)}`}
                  className="input-style text-lg font-medium tabular-nums"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => { setPaidAmount(String(total)); setModalError(''); }}
                    className="px-2.5 py-1 text-xs rounded border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
                  >
                    Exact ({fmtMoney(total)})
                  </button>
                  {[100, 500, 1000, 2000].map((note) => (
                    <button
                      key={note}
                      type="button"
                      onClick={() => { setPaidAmount(String(note)); setModalError(''); }}
                      className="px-2.5 py-1 text-xs rounded border border-[var(--border)] hover:border-[var(--primary)] cursor-pointer"
                    >
                      ৳{note}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-md border border-[var(--border)] p-3 flex items-center justify-between">
                <span className="text-sm text-[var(--fg-muted)]">
                  {isPaymentShort ? 'Short / Due' : 'Return / Change'}
                </span>
                <span className={`text-xl font-medium tabular-nums ${isPaymentShort ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                  {isPaymentShort ? fmtMoney(shortAmount) : fmtMoney(returnAmount)}
                </span>
              </div>

              {isPaymentShort && hasPaidInput ? (
                <p className="text-xs text-rose-600">Paid amount is less than required total. Cannot complete sale.</p>
              ) : null}
            </div>

            <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => { setConfirmOpen(false); setModalError(''); }}
                className="magic-btn-secondary flex-1 py-2.5 cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || isPaymentShort}
                className="magic-btn-primary flex-1 py-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? 'Completing...' : 'Complete Sale'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
