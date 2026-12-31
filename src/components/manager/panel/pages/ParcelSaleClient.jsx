'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { BiPackage } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';
import { printOrderSlip } from '@/lib/slips/orderSlip';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const EMPTY_FORM = {
  customer_name: '',
  customer_phone: '',
  customer_email: '',
  shipping_address: '',
  shipping_city: '',
  shipping_state: '',
  channel: 'phone',
  courier: 'later',
  recipient_city: '',
  recipient_zone: '',
  recipient_area: '',
  item_weight: '0.5',
  delivery_type: '48',
  payment_mode: 'cod',
  payment_method: 'bkash',
  advance_amount: '',
  balance_id: '',
  shipping_charge: '0',
  discount_amount: '0',
  customer_note: '',
  internal_note: '',
};

export default function ManagerParcelSaleClient() {
  const [q, setQ] = useState('');
  const [products, setProducts] = useState([]);
  const [balances, setBalances] = useState([]);
  const [couriers, setCouriers] = useState({ pathao: { configured: false, missing_keys: [] }, steadfast: { configured: false, missing_keys: [] } });
  const [cart, setCart] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [cities, setCities] = useState([]);
  const [zones, setZones] = useState([]);
  const [areas, setAreas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [courierWarning, setCourierWarning] = useState('');

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/manager/parcel-sale?q=${encodeURIComponent(q)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setProducts(Array.isArray(json.data) ? json.data : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        if (json.meta?.couriers) setCouriers(json.meta.couriers);
      } else {
        toast.error(json.error || 'Could not load products.');
      }
    } catch {
      toast.error('Network error while loading products.');
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(loadProducts, 200);
    return () => clearTimeout(t);
  }, [loadProducts]);

  useEffect(() => {
    if (form.courier !== 'pathao' || !couriers.pathao?.configured || cities.length > 0) return;
    fetch('/api/manager/pathao/locations?type=cities')
      .then((r) => r.json())
      .then((j) => { if (j?.ok && Array.isArray(j.data)) setCities(j.data); })
      .catch(() => {});
  }, [form.courier, couriers.pathao?.configured, cities.length]);

  useEffect(() => {
    if (form.courier !== 'pathao' || !couriers.pathao?.configured || !form.recipient_city) return;
    fetch(`/api/manager/pathao/locations?type=zones&city_id=${encodeURIComponent(form.recipient_city)}`)
      .then((r) => r.json())
      .then((j) => { if (j?.ok && Array.isArray(j.data)) setZones(j.data); })
      .catch(() => {});
  }, [form.courier, couriers.pathao?.configured, form.recipient_city]);

  useEffect(() => {
    if (form.courier !== 'pathao' || !couriers.pathao?.configured || !form.recipient_zone) return;
    fetch(`/api/manager/pathao/locations?type=areas&zone_id=${encodeURIComponent(form.recipient_zone)}`)
      .then((r) => r.json())
      .then((j) => { if (j?.ok && Array.isArray(j.data)) setAreas(j.data); })
      .catch(() => {});
  }, [form.courier, couriers.pathao?.configured, form.recipient_zone]);

  function addItem(p) {
    const label = `${p.product_name}${p.variant_name && p.variant_name !== 'Default' ? ` · ${p.variant_name}` : ''}`;
    const available = Math.max(0, Number(p.available_stock || 0));
    if (available <= 0) {
      toast.error(`${label} is out of stock.`);
      return;
    }
    const existing = cart.find((i) => i.variant_id === p.variant_id);
    if (existing && existing.quantity >= available) {
      toast.error(`Only ${available} available for ${label}.`);
      return;
    }
    const sellingPrice = Number(p.selling_price || 0);
    const finalPrice = p.final_price !== undefined ? Number(p.final_price) : sellingPrice;
    setCart((prev) => {
      const ex = prev.find((i) => i.variant_id === p.variant_id);
      if (ex) {
        return prev.map((i) =>
          i.variant_id === p.variant_id ? { ...i, available_stock: available, quantity: Math.min(i.quantity + 1, available) } : i
        );
      }
      return [...prev, { variant_id: p.variant_id, name: label, barcode: p.barcode || '', unit_price: finalPrice, available_stock: available, quantity: 1 }];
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
    const live = products.find((p) => p.variant_id === id);
    const maxAvail = live ? Math.max(0, Number(live.available_stock || 0)) : Math.max(0, Number(target.available_stock || 0));
    if (raw > maxAvail) {
      toast.error(`Only ${maxAvail} available for ${target.name}.`);
      setCart((prev) => prev.map((i) => (i.variant_id === id ? { ...i, quantity: maxAvail, available_stock: maxAvail } : i)));
      return;
    }
    setCart((prev) => prev.map((i) => (i.variant_id === id ? { ...i, quantity: raw, available_stock: maxAvail } : i)));
  }

  const subtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const discountNum = Number(form.discount_amount || 0);
  const shippingNum = Number(form.shipping_charge || 0);
  const total = Number(Math.max(subtotal - discountNum + shippingNum, 0).toFixed(2));
  const advanceNum = form.payment_mode === 'paid' ? total : form.payment_mode === 'partial' ? Math.min(Math.max(Number(form.advance_amount || 0), 0), total) : 0;
  const codDue = Number(Math.max(total - advanceNum, 0).toFixed(2));

  async function estimatePathaoPrice() {
    if (!form.recipient_city || !form.recipient_zone) {
      toast.error('Select Pathao city and zone first.');
      return;
    }
    try {
      const qs = new URLSearchParams({
        type: 'price',
        city_id: form.recipient_city,
        zone_id: form.recipient_zone,
        weight: form.item_weight || '0.5',
        delivery_type: form.delivery_type || '48',
      });
      const res = await fetch(`/api/manager/pathao/locations?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.data?.final_price !== undefined) {
        setForm((prev) => ({ ...prev, shipping_charge: String(json.data.final_price) }));
        toast.success(`Pathao estimate: ${fmtMoney(json.data.final_price)}`);
      } else {
        toast.error(json.error || 'Could not calculate Pathao fee.');
      }
    } catch {
      toast.error('Network error while fetching Pathao rate.');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Add at least one product.');
      return;
    }
    setSubmitting(true);
    setCourierWarning('');
    try {
      const res = await fetch('/api/manager/parcel-sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          recipient_city: form.recipient_city ? Number(form.recipient_city) : undefined,
          recipient_zone: form.recipient_zone ? Number(form.recipient_zone) : undefined,
          recipient_area: form.recipient_area ? Number(form.recipient_area) : undefined,
          item_weight: Number(form.item_weight || 0.5),
          delivery_type: Number(form.delivery_type || 48),
          advance_amount: form.payment_mode === 'partial' ? Number(form.advance_amount || 0) : 0,
          balance_id: form.balance_id || null,
          shipping_charge: shippingNum,
          discount_amount: discountNum,
          items: cart.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not create parcel order.');
        return;
      }
      if (json.courier_warning) {
        setCourierWarning(json.courier_warning);
        toast.error(json.courier_warning);
      } else {
        toast.success(json.message || 'Parcel order created.');
      }
      setReceipt(json.data);
      setCart([]);
      setForm(EMPTY_FORM);
      printOrderSlip(json.data, { thermal: false });
      loadProducts();
    } catch {
      toast.error('Network error while creating parcel order.');
    } finally {
      setSubmitting(false);
    }
  }

  const selectedCourierNotReady =
    (form.courier === 'pathao' && !couriers.pathao?.configured) ||
    (form.courier === 'steadfast' && !couriers.steadfast?.configured);

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Parcel Sale</h1>
          <p className="panel-subtitle">Create shipping &amp; courier-delivery orders via Pathao or Steadfast.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/manager/pathao" className="magic-btn-secondary text-xs">Pathao Orders</Link>
          <Link href="/manager/steadfast" className="magic-btn-secondary text-xs">Steadfast Orders</Link>
        </div>
      </div>

      {courierWarning ? (
        <div className="rounded-md border border-amber-400/60 px-4 py-2.5 text-sm text-amber-800 dark:text-amber-300">
          {courierWarning}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product, variant, or barcode..."
            className="input-style min-w-0"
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
                  <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
                ) : products.length === 0 ? (
                  <tr><td colSpan={6} className="panel-empty">No products found.</td></tr>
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
                      className={`${outOfStock ? 'opacity-50 cursor-not-allowed' : atMax ? 'cursor-not-allowed bg-[var(--primary)]/5' : 'cursor-pointer hover:bg-[var(--bg-subtle,rgba(0,0,0,0.03))] dark:hover:bg-white/5'} ${inCart && !atMax ? 'bg-[var(--primary)]/5' : ''}`}
                    >
                      <td>
                        {p.image_url ? (
                          <Image src={p.image_url} alt={p.product_name || 'Product'} width={40} height={40} unoptimized className="w-10 h-10 rounded object-cover border border-[var(--border)] bg-[var(--bg)]" />
                        ) : (
                          <div className="w-10 h-10 rounded border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[var(--fg-subtle)]"><BiPackage className="text-lg" /></div>
                        )}
                      </td>
                      <td className="min-w-[160px]">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{p.product_name}{p.variant_name && p.variant_name !== 'Default' ? ` · ${p.variant_name}` : ''}</span>
                          {inCart ? <span className="panel-badge shrink-0">{inCart.quantity}×</span> : null}
                        </div>
                        <p className="text-[11px] text-[var(--fg-subtle)] font-mono">{p.barcode || '—'}</p>
                      </td>
                      <td className={`text-right text-sm tabular-nums ${outOfStock ? 'text-rose-600' : ''}`}>{stock}</td>
                      <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">{fmtMoney(orig)}</td>
                      <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">
                        {discAmt > 0 ? <span>{fmtMoney(discAmt)}{isPct ? <span className="block text-[10px] text-[var(--fg-subtle)]">({Number(p.discount)}%)</span> : null}</span> : '—'}
                      </td>
                      <td className="text-right text-sm font-medium tabular-nums text-[var(--primary)]">{fmtMoney(finalP)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="panel-card space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
            <h2 className="panel-section-title">Shipping Order</h2>
            <span className="text-[11px] text-[var(--fg-muted)]">{cart.reduce((s, i) => s + i.quantity, 0)} items</span>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-3 text-center">Click products to add them.</p>
            ) : cart.map((i) => {
              const live = products.find((p) => p.variant_id === i.variant_id);
              const maxAvail = live ? Math.max(0, Number(live.available_stock || 0)) : i.available_stock;
              return (
                <div key={i.variant_id} className="flex items-center justify-between gap-2 text-xs border border-[var(--border)] rounded p-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{i.name}</p>
                    <p className="text-[var(--fg-subtle)]">{fmtMoney(i.unit_price)} × {i.quantity}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setQty(i.variant_id, i.quantity - 1)} className="px-2 py-0.5 border border-[var(--border)] rounded cursor-pointer">−</button>
                    <span className="w-6 text-center">{i.quantity}</span>
                    <button type="button" disabled={i.quantity >= maxAvail} onClick={() => setQty(i.variant_id, i.quantity + 1)} className="px-2 py-0.5 border border-[var(--border)] rounded cursor-pointer disabled:opacity-40">+</button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-medium text-[var(--fg-muted)]">Recipient</p>
            <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Customer name *" className="input-style !py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input required value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} placeholder="Phone (01XXXXXXXXX) *" className="input-style !py-2 text-xs" />
              <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="input-style !py-2 text-xs">
                <option value="phone">Phone Order</option>
                <option value="social">Social / Page</option>
                <option value="online">Online</option>
              </select>
            </div>
            <textarea required rows={2} value={form.shipping_address} onChange={(e) => setForm({ ...form, shipping_address: e.target.value })} placeholder="Full delivery address *" className="input-style !py-2 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input value={form.shipping_city} onChange={(e) => setForm({ ...form, shipping_city: e.target.value })} placeholder="District / City" className="input-style !py-2 text-xs" />
              <input value={form.shipping_state} onChange={(e) => setForm({ ...form, shipping_state: e.target.value })} placeholder="Area / Thana" className="input-style !py-2 text-xs" />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-medium text-[var(--fg-muted)]">Courier Service</p>
            <select value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} className="input-style !py-2 text-xs">
              <option value="later">Assign Courier Later</option>
              <option value="steadfast">Steadfast Courier {couriers.steadfast?.configured ? '✓' : '(Keys missing)'}</option>
              <option value="pathao">Pathao Courier {couriers.pathao?.configured ? '✓' : '(Keys missing)'}</option>
            </select>

            {selectedCourierNotReady ? (
              <p className="text-[11px] text-rose-600">
                Missing in .env: {(form.courier === 'pathao' ? couriers.pathao?.missing_keys : couriers.steadfast?.missing_keys)?.join(', ')}. Choose &ldquo;Assign Courier Later&rdquo; or configure .env keys.
              </p>
            ) : null}

            {form.courier === 'pathao' ? (
              <div className="space-y-2 rounded border border-[var(--border)] p-2.5">
                {cities.length > 0 ? (
                  <>
                    <select value={form.recipient_city} onChange={(e) => { setZones([]); setAreas([]); setForm({ ...form, recipient_city: e.target.value, recipient_zone: '', recipient_area: '' }); }} className="input-style !py-1.5 text-xs">
                      <option value="">Select Pathao City *</option>
                      {cities.map((c) => <option key={c.city_id} value={c.city_id}>{c.city_name}</option>)}
                    </select>
                    <select value={form.recipient_zone} onChange={(e) => { setAreas([]); setForm({ ...form, recipient_zone: e.target.value, recipient_area: '' }); }} className="input-style !py-1.5 text-xs">
                      <option value="">Select Zone *</option>
                      {zones.map((z) => <option key={z.zone_id} value={z.zone_id}>{z.zone_name}</option>)}
                    </select>
                    <select value={form.recipient_area} onChange={(e) => setForm({ ...form, recipient_area: e.target.value })} className="input-style !py-1.5 text-xs">
                      <option value="">Area (optional)</option>
                      {areas.map((a) => <option key={a.area_id} value={a.area_id}>{a.area_name}</option>)}
                    </select>
                  </>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    <input type="number" min="1" value={form.recipient_city} onChange={(e) => setForm({ ...form, recipient_city: e.target.value })} placeholder="City ID" className="input-style !py-1.5 text-xs" />
                    <input type="number" min="1" value={form.recipient_zone} onChange={(e) => setForm({ ...form, recipient_zone: e.target.value })} placeholder="Zone ID" className="input-style !py-1.5 text-xs" />
                    <input type="number" min="1" value={form.recipient_area} onChange={(e) => setForm({ ...form, recipient_area: e.target.value })} placeholder="Area ID" className="input-style !py-1.5 text-xs" />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" step="0.1" min="0.5" value={form.item_weight} onChange={(e) => setForm({ ...form, item_weight: e.target.value })} placeholder="Weight (kg)" className="input-style !py-1.5 text-xs" />
                  <select value={form.delivery_type} onChange={(e) => setForm({ ...form, delivery_type: e.target.value })} className="input-style !py-1.5 text-xs">
                    <option value="48">Normal (48h)</option>
                    <option value="12">On-Demand (12h)</option>
                  </select>
                </div>
                {couriers.pathao?.configured ? (
                  <button type="button" onClick={estimatePathaoPrice} className="magic-btn-secondary w-full !py-1 text-xs cursor-pointer">Estimate Pathao Fee</button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-medium text-[var(--fg-muted)]">Payment &amp; Charges</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Delivery Charge</label>
                <input type="number" min="0" step="0.01" value={form.shipping_charge} onChange={(e) => setForm({ ...form, shipping_charge: e.target.value })} className="input-style !py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Extra Discount</label>
                <input type="number" min="0" step="0.01" value={form.discount_amount} onChange={(e) => setForm({ ...form, discount_amount: e.target.value })} className="input-style !py-1.5 text-xs" />
              </div>
            </div>
            <select value={form.payment_mode} onChange={(e) => setForm({ ...form, payment_mode: e.target.value })} className="input-style !py-2 text-xs">
              <option value="cod">Cash on Delivery (Full COD)</option>
              <option value="partial">Advance Paid + Remaining COD</option>
              <option value="paid">Fully Paid in Advance</option>
            </select>
            {form.payment_mode !== 'cod' ? (
              <div className="space-y-2">
                {form.payment_mode === 'partial' ? (
                  <input type="number" min="0" step="0.01" value={form.advance_amount} onChange={(e) => setForm({ ...form, advance_amount: e.target.value })} placeholder="Advance paid (৳)" className="input-style !py-1.5 text-xs" />
                ) : null}
                <div className="grid grid-cols-2 gap-2">
                  <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style !py-1.5 text-xs">
                    <option value="bkash">bKash</option>
                    <option value="nagad">Nagad</option>
                    <option value="rocket">Rocket</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="card">Card</option>
                  </select>
                  <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style !py-1.5 text-xs">
                    <option value="">Default Account</option>
                    {balances.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </div>
              </div>
            ) : null}
            <input value={form.customer_note} onChange={(e) => setForm({ ...form, customer_note: e.target.value })} placeholder="Courier instruction / note" className="input-style !py-2 text-xs" />
          </div>

          <div className="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex justify-between text-[var(--fg-muted)]"><span>Subtotal</span><span>{fmtMoney(subtotal)}</span></div>
            {shippingNum > 0 ? <div className="flex justify-between text-[var(--fg-muted)]"><span>Delivery</span><span>{fmtMoney(shippingNum)}</span></div> : null}
            {discountNum > 0 ? <div className="flex justify-between text-[var(--fg-muted)]"><span>Discount</span><span>−{fmtMoney(discountNum)}</span></div> : null}
            <div className="flex justify-between font-medium text-base"><span>Total</span><span className="text-[var(--primary)]">{fmtMoney(total)}</span></div>
            <div className="flex justify-between text-xs text-[var(--fg-muted)]"><span>Advance: {fmtMoney(advanceNum)}</span><span>COD Due: {fmtMoney(codDue)}</span></div>
          </div>

          <button type="submit" disabled={submitting || cart.length === 0 || selectedCourierNotReady} className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-50">
            {submitting ? 'Creating Parcel Order...' : form.courier === 'later' ? 'Create Shipping Order' : `Create & Send to ${form.courier === 'pathao' ? 'Pathao' : 'Steadfast'}`}
          </button>

          {receipt ? (
            <div className="rounded border border-[var(--border)] p-3 text-xs space-y-1.5">
              <p className="font-medium text-[var(--secondary)]">Order: {receipt.order_number}</p>
              {receipt.courier_consignment_id ? <p>Courier: {receipt.courier_name} · #{receipt.courier_consignment_id}</p> : <p>Status: Ready to dispatch</p>}
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => printOrderSlip(receipt, { thermal: false })} className="magic-btn-secondary flex-1 !py-1 text-xs cursor-pointer">Print Slip</button>
                <Link href={`/manager/orders/${receipt.id}`} className="magic-btn-secondary flex-1 !py-1 text-xs text-center">View Order</Link>
              </div>
            </div>
          ) : null}
        </form>
      </div>
    </div>
  );
}
