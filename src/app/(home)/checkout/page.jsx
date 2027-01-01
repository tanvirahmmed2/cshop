'use client';

import { Suspense, useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BiCheckCircle, BiCreditCard, BiMap, BiMoney, BiPackage, BiPlus, BiPurchaseTag } from 'react-icons/bi';
import { Context } from '@/components/home/Context';
import { toast } from '@/components/ui/Toaster';

const EMPTY_ADDR = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line_1: '',
  address_line_2: '',
  city: 'Dhaka',
  state: '',
  postal_code: '',
  is_default_shipping: true,
};

function findZoneForAddress(zones, addr) {
  if (!addr || zones.length === 0) return null;
  const candidates = [addr.city, addr.state].map((v) => String(v || '').trim().toLowerCase()).filter(Boolean);
  for (const c of candidates) {
    const exact = zones.find((z) => String(z.district_name || '').toLowerCase() === c);
    if (exact) return exact;
  }
  for (const c of candidates) {
    const partial = zones.find((z) => {
      const zn = String(z.district_name || '').toLowerCase();
      return zn && (c.includes(zn) || zn.includes(c));
    });
    if (partial) return partial;
  }
  return null;
}

function CheckoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ctx = useContext(Context);
  const user = ctx?.user;
  const cart = ctx?.cart || [];
  const cartSubtotal = Number(ctx?.cartSubtotal || 0);
  const cartSavings = Number(ctx?.cartSavings || 0);

  const [authChecked, setAuthChecked] = useState(false);
  const [authedUserId, setAuthedUserId] = useState('');
  const [addresses, setAddresses] = useState([]);
  const [zones, setZones] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [addingAddress, setAddingAddress] = useState(false);
  const [newAddr, setNewAddr] = useState(EMPTY_ADDR);
  const [savingAddr, setSavingAddr] = useState(false);

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [customerNote, setCustomerNote] = useState('');
  const [placing, setPlacing] = useState(false);

  const paymentFlag = searchParams.get('payment');

  useEffect(() => {
    let active = true;
    fetch('/api/home/delivery-zones')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (active && j?.ok) { const zs = Array.isArray(j.data) ? j.data : []; setZones(zs); if (zs.length > 0 && !zs.some((z) => z.district_name === 'Dhaka')) setNewAddr((p) => ({ ...p, city: zs[0].district_name })); } })
      .catch(() => {});

    fetch('/api/user-auth/signin')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!active) return;
        if (!j?.ok || !j?.data) {
          router.replace('/user-auth/signin?next=/checkout');
          return;
        }
        setAuthedUserId(j.data.id || '');
        setAuthChecked(true);
        fetch('/api/user/addresses')
          .then((ar) => (ar.ok ? ar.json() : null))
          .then((aj) => {
            if (!active || !aj?.ok) return;
            const list = Array.isArray(aj.data) ? aj.data : [];
            setAddresses(list);
            const def = list.find((a) => a.is_default_shipping) || list[0];
            if (def) setSelectedAddressId(def.id);
            else setAddingAddress(true);
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) router.replace('/user-auth/signin?next=/checkout');
      });
    return () => { active = false; };
  }, [router]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) || null;
  const matchedZone = useMemo(() => findZoneForAddress(zones, selectedAddress), [zones, selectedAddress]);
  const shippingCharge = cart.length > 0 ? (matchedZone ? Number(matchedZone.delivery_charge) : 120) : 0;
  const promoDiscount = appliedPromo ? Math.min(Number(appliedPromo.discount_amount || 0), cartSubtotal) : 0;
  const grandTotal = Math.max(Number((cartSubtotal - promoDiscount + shippingCharge).toFixed(2)), 0);

  async function applyPromo() {
    const code = promoInput.trim().toUpperCase();
    if (!code) return toast.error('Enter a promo code first.');
    setCheckingPromo(true);
    try {
      const res = await fetch(`/api/user/checkout/promo?code=${encodeURIComponent(code)}&subtotal=${encodeURIComponent(cartSubtotal)}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setAppliedPromo(null);
        toast.error(json.error || 'Invalid promo code.');
        return;
      }
      setAppliedPromo(json.data);
      toast.success(`Promo "${json.data.code}" applied!`);
    } catch {
      toast.error('Could not validate promo code.');
    } finally {
      setCheckingPromo(false);
    }
  }

  async function saveAddress(e) {
    e.preventDefault();
    setSavingAddr(true);
    try {
      const res = await fetch('/api/user/addresses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAddr),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save address.');
        return;
      }
      const created = json.data;
      setAddresses((prev) => [created, ...prev.map((a) => (created.is_default_shipping ? { ...a, is_default_shipping: false } : a))]);
      setSelectedAddressId(created.id);
      setNewAddr(EMPTY_ADDR);
      setAddingAddress(false);
      toast.success('Address saved and selected.');
    } catch {
      toast.error('Network error.');
    } finally {
      setSavingAddr(false);
    }
  }

  async function placeOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return toast.error('Your cart is empty.');
    if (!selectedAddressId) return toast.error('Please select or add a delivery address.');
    const missingVariant = cart.find((i) => !i.variant_id);
    if (missingVariant) return toast.error(`Please re-add "${missingVariant.name}" from its product page.`);

    setPlacing(true);
    try {
      const res = await fetch('/api/user/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address_id: selectedAddressId,
          payment_method: paymentMethod,
          coupon_code: appliedPromo?.code || '',
          customer_note: customerNote,
          items: cart.map((i) => ({ variant_id: i.variant_id, quantity: Number(i.quantity || 1) })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not place order.');
        return;
      }

      if (paymentMethod === 'paystation' && json.data?.payment_url) {
        window.location.href = json.data.payment_url;
        return;
      }

      await ctx?.clearCart?.();
      toast.success(`Order ${json.data.order_number} placed!`);
      const uid = authedUserId || user?.id || '';
      router.push(uid ? `/user/${uid}/orders?placed=${encodeURIComponent(json.data.order_number)}&orderId=${encodeURIComponent(json.data.order_id)}` : `/track-orders`);
    } catch {
      toast.error('Network error while placing order.');
    } finally {
      setPlacing(false);
    }
  }

  if (!authChecked) {
    return <div className="w-full py-24 flex justify-center"><span className="loader loader-md" /></div>;
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
        <div>
          <h1 className="text-2xl font-medium text-[var(--fg)]">Checkout</h1>
          <p className="text-sm text-[var(--fg-muted)]">Select your delivery district, address, promo code, and payment method.</p>
        </div>
        <Link href="/products" className="text-xs text-[var(--primary)] hover:underline">← Continue Shopping</Link>
      </div>

      {paymentFlag === 'failed' || paymentFlag === 'error' || paymentFlag === 'mismatch' ? (
        <div className="rounded-md border border-red-300 dark:border-red-800 bg-[var(--bg)] px-4 py-3 text-sm text-red-600 dark:text-red-400">
          {paymentFlag === 'mismatch'
            ? 'Payment verification flagged a mismatch. Our team will review your order shortly.'
            : 'Your previous PayStation payment was not completed. You can try again below.'}
        </div>
      ) : null}

      {cart.length === 0 ? (
        <div className="magic-card p-10 text-center space-y-3">
          <BiPackage className="text-4xl text-[var(--fg-subtle)] mx-auto" />
          <p className="text-sm text-[var(--fg-muted)]">Your cart is currently empty.</p>
          <Link href="/products" className="magic-btn-primary text-xs inline-flex">Browse Products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            <section className="magic-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-medium flex items-center gap-2">
                  <BiMap className="text-[var(--primary)]" />
                  Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => setAddingAddress((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-[var(--primary)] hover:underline cursor-pointer"
                >
                  <BiPlus className="text-sm" />
                  {addingAddress ? 'Close' : 'Add New Address'}
                </button>
              </div>

              {addingAddress ? (
                <form onSubmit={saveAddress} className="rounded-md border border-[var(--border)] p-4 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input required value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} placeholder="Label (Home/Office)" className="input-style" />
                    <input required value={newAddr.recipient_name} onChange={(e) => setNewAddr({ ...newAddr, recipient_name: e.target.value })} placeholder="Recipient name *" className="input-style" />
                    <input required value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} placeholder="Phone *" className="input-style" />
                  </div>
                  <input required value={newAddr.address_line_1} onChange={(e) => setNewAddr({ ...newAddr, address_line_1: e.target.value })} placeholder="Full address (house, road, area) *" className="input-style" />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {zones.length > 0 ? (
                      <select required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="input-style">
                        {zones.map((z) => (
                          <option key={z.id} value={z.district_name}>
                            {z.district_name} (৳{Number(z.delivery_charge).toFixed(0)})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input required value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} placeholder="District *" className="input-style" />
                    )}
                    <input value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} placeholder="Thana / Area" className="input-style" />
                    <input value={newAddr.postal_code} onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })} placeholder="Postal code" className="input-style" />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setAddingAddress(false)} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs cursor-pointer">Cancel</button>
                    <button type="submit" disabled={savingAddr} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">{savingAddr ? 'Saving...' : 'Save & Select'}</button>
                  </div>
                </form>
              ) : null}

              {addresses.length === 0 ? (
                <p className="text-xs text-[var(--fg-muted)]">Add a delivery address above to continue.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {addresses.map((a) => {
                    const active = selectedAddressId === a.id;
                    const z = findZoneForAddress(zones, a);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setSelectedAddressId(a.id)}
                        className={`rounded-md border p-3.5 text-left space-y-1 transition-colors cursor-pointer ${
                          active ? 'border-[var(--primary)]' : 'border-[var(--border)] hover:border-[var(--primary)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--fg)]">{a.label}</span>
                          {active ? <BiCheckCircle className="text-base text-[var(--primary)]" /> : null}
                        </div>
                        <p className="text-sm font-medium">{a.recipient_name}</p>
                        <p className="text-xs text-[var(--fg-muted)]">{a.phone}</p>
                        <p className="text-xs text-[var(--fg-subtle)]">{a.address_line_1}{a.city ? `, ${a.city}` : ''}</p>
                        {z ? <p className="text-[11px] text-[var(--primary)]">Delivery: ৳{Number(z.delivery_charge).toFixed(0)}</p> : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="magic-card p-5 space-y-4">
              <h2 className="text-base font-medium">Payment Method</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`rounded-md border p-4 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    paymentMethod === 'cod' ? 'border-[var(--primary)]' : 'border-[var(--border)] hover:border-[var(--primary)]'
                  }`}
                >
                  <BiMoney className="text-xl text-[var(--primary)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">Cash on Delivery</p>
                    <p className="text-xs text-[var(--fg-muted)]">Pay in cash when your parcel arrives.</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('paystation')}
                  className={`rounded-md border p-4 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    paymentMethod === 'paystation' ? 'border-[var(--primary)]' : 'border-[var(--border)] hover:border-[var(--primary)]'
                  }`}
                >
                  <BiCreditCard className="text-xl text-[var(--primary)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium">PayStation Online</p>
                    <p className="text-xs text-[var(--fg-muted)]">bKash, Nagad, cards & online banking.</p>
                  </div>
                </button>
              </div>
            </section>

            <section className="magic-card p-5 space-y-2">
              <label className="text-sm font-medium block">Order Note (optional)</label>
              <textarea
                rows={3}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Delivery instructions, preferred time, landmark..."
                className="input-style"
              />
            </section>
          </div>

          <form onSubmit={placeOrder} className="lg:col-span-5 magic-card p-5 space-y-4 lg:sticky lg:top-20">
            <h2 className="text-base font-medium border-b border-[var(--border)] pb-3">
              Order Summary ({cart.reduce((s, i) => s + Number(i.quantity || 0), 0)})
            </h2>

            <ul className="divide-y divide-[var(--border)] max-h-72 overflow-y-auto">
              {cart.map((item) => (
                <li key={item.key} className="py-2.5 flex items-center gap-3 text-sm">
                  <div className="h-12 w-12 shrink-0 rounded border border-[var(--border)] overflow-hidden flex items-center justify-center bg-[var(--bg)]">
                    {item.image_url ? <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" /> : <BiPackage className="text-[var(--fg-subtle)]" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-xs">{item.name}</p>
                    {item.variant_count > 1 && item.variant_name ? (
                      <p className="text-[11px] text-[var(--fg-subtle)] truncate">{item.variant_name}</p>
                    ) : null}
                    <p className="text-[11px] text-[var(--fg-muted)]">Qty: {item.quantity} × ৳{Number(item.price || 0).toLocaleString()}</p>
                  </div>
                  <span className="text-xs font-medium shrink-0">৳{(Number(item.price || 0) * Number(item.quantity || 1)).toLocaleString()}</span>
                </li>
              ))}
            </ul>

            <div className="border-t border-[var(--border)] pt-3 space-y-2">
              <label className="text-xs font-medium flex items-center gap-1.5 text-[var(--fg-muted)]">
                <BiPurchaseTag className="text-[var(--primary)]" /> Promo Code
              </label>
              {appliedPromo ? (
                <div className="flex items-center justify-between rounded-md border border-emerald-300 px-3 py-2 text-xs">
                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400">
                    {appliedPromo.code} (-৳{Number(appliedPromo.discount_amount).toFixed(2)})
                  </span>
                  <button type="button" onClick={() => { setAppliedPromo(null); setPromoInput(''); }} className="text-red-600 dark:text-red-400 hover:underline cursor-pointer">
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Enter voucher code"
                    className="input-style !py-1.5 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={applyPromo}
                    disabled={checkingPromo}
                    className="magic-btn-secondary !py-1.5 !px-3 text-xs shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {checkingPromo ? '...' : 'Apply'}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-[var(--border)] pt-3 text-sm">
              <div className="flex justify-between text-[var(--fg-muted)]">
                <span>Subtotal</span>
                <span>৳{cartSubtotal.toLocaleString()}</span>
              </div>
              {cartSavings > 0 ? (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-xs">
                  <span>Product Discount Savings</span>
                  <span>-৳{cartSavings.toLocaleString()}</span>
                </div>
              ) : null}
              {promoDiscount > 0 ? (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 text-xs">
                  <span>Promo ({appliedPromo.code})</span>
                  <span>-৳{promoDiscount.toLocaleString()}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-[var(--fg-muted)]">
                <span>Delivery ({matchedZone ? matchedZone.district_name : 'Standard'})</span>
                <span>৳{shippingCharge.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-[var(--border)] pt-2 text-base font-medium">
                <span>Total</span>
                <span className="text-[var(--primary)]">৳{grandTotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placing || !selectedAddressId}
              className="magic-btn-primary w-full py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              {placing ? 'Processing...' : paymentMethod === 'paystation' ? `Pay ৳${grandTotal.toLocaleString()} with PayStation` : `Place COD Order · ৳${grandTotal.toLocaleString()}`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="w-full py-24 flex justify-center"><span className="loader loader-md" /></div>}>
      <CheckoutInner />
    </Suspense>
  );
}
