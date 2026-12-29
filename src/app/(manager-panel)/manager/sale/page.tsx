'use client';

import { useCallback, useEffect, useState } from 'react';

export default function SalePage() {
  const [q, setQ] = useState('');
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('0000000000');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [discount, setDiscount] = useState(0);
  const [paidAmount, setPaidAmount] = useState('');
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
    setCart((prev) => {
      const ex = prev.find((i) => i.variant_id === p.variant_id);
      if (ex) return prev.map((i) => (i.variant_id === p.variant_id ? { ...i, quantity: i.quantity + 1 } : i));
      return [...prev, { variant_id: p.variant_id, name: p.product_name, sku: p.sku, unit_price: Number(p.selling_price || 0), quantity: 1 }];
    });
  }

  function setQty(id, qty) {
    const next = Math.max(0, Number(qty || 0));
    setCart((prev) => (next === 0 ? prev.filter((i) => i.variant_id !== id) : prev.map((i) => (i.variant_id === id ? { ...i, quantity: next } : i))));
  }

  const subtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const total = Math.max(subtotal - Number(discount || 0), 0);

  async function checkout() {
    if (cart.length === 0) return setMessage({ type: 'error', text: 'Add at least one item.' });
    setSubmitting(true);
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
          paid_amount: paidAmount !== '' ? Number(paidAmount) : total,
          items: cart.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity, unit_price: i.unit_price })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setMessage({ type: 'error', text: json.error || 'Checkout failed.' });
        return;
      }
      setReceipt(json.data);
      setCart([]);
      setDiscount(0);
      setPaidAmount('');
      setMessage({ type: 'success', text: `Sale ${json.data.order_number} completed.` });
      loadProducts();
    } catch {
      setMessage({ type: 'error', text: 'Network error.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">POS Billing</h1>
        <p className="text-sm text-[var(--fg-muted)]">Scan barcode or search SKU to create an offline sale.</p>
      </div>
      {message ? (
        <div className={`rounded-md border px-4 py-2.5 text-sm ${message.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`}>
          {message.text}
        </div>
      ) : null}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-4">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product, SKU, or barcode..." className="input-style" />
          {loading ? <div className="py-10 text-center"><span className="loader loader-sm" /></div> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {products.length === 0 ? <p className="col-span-full text-sm text-[var(--fg-muted)]">No POS items found.</p> : products.map((p) => (
                <button key={p.variant_id} type="button" onClick={() => addItem(p)} className="magic-card p-3.5 text-left hover:border-[var(--primary)] cursor-pointer space-y-1">
                  <p className="font-medium text-sm truncate">{p.product_name}</p>
                  <p className="text-xs text-[var(--fg-subtle)]">{p.sku} • Stock: {p.available_stock}</p>
                  <p className="text-base font-semibold text-[var(--primary)]">৳{Number(p.selling_price).toLocaleString()}</p>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="magic-card p-4 space-y-4 h-fit">
          <h2 className="font-semibold border-b border-[var(--border)] pb-2">Bill Summary</h2>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {cart.length === 0 ? <p className="text-xs text-[var(--fg-muted)] py-4 text-center">Cart is empty.</p> : cart.map((i) => (
              <div key={i.variant_id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{i.name}</p><p className="text-xs text-[var(--fg-subtle)]">৳{i.unit_price} × {i.quantity}</p></div>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setQty(i.variant_id, i.quantity - 1)} className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer">−</button>
                  <span className="w-6 text-center text-xs">{i.quantity}</span>
                  <button type="button" onClick={() => setQty(i.variant_id, i.quantity + 1)} className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer">+</button>
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" className="input-style" />
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Customer phone" className="input-style" />
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-style">
              <option value="cash">Cash</option><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="rocket">Rocket</option><option value="card">Card</option><option value="bank_transfer">Bank Transfer</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} placeholder="Discount" className="input-style min-w-0" />
              <input type="number" min="0" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder={`Paid (${total})`} className="input-style min-w-0" />
            </div>
          </div>
          <div className="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex justify-between text-[var(--fg-muted)]"><span>Subtotal</span><span>৳{subtotal.toLocaleString()}</span></div>
            <div className="flex justify-between font-bold text-base"><span>Total</span><span className="text-[var(--primary)]">৳{total.toLocaleString()}</span></div>
          </div>
          <button type="button" onClick={checkout} disabled={submitting} className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-50">
            {submitting ? 'Processing...' : 'Complete Sale'}
          </button>
          {receipt ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <p className="font-semibold">Invoice: {receipt.order_number}</p>
              <p>Total: ৳{Number(receipt.total_amount).toLocaleString()} | Paid: ৳{Number(receipt.paid_amount).toLocaleString()}</p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

