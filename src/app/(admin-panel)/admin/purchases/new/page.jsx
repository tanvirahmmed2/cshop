'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from '@/components/ui/Toaster';
import { printPurchaseSlip } from '@/lib/slips/purchaseSlip';

const EMPTY_FORM = {
  branch_id: '',
  supplier_id: '',
  status_code: 'received',
  reference_no: '',
  purchase_date: '',
  discount_amount: '0',
  tax_amount: '0',
  shipping_cost: '0',
  paid_amount: '',
  account_target: 'branch',
  branch_balance_id: '',
  balance_id: '',
  payment_method: 'cash',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminNewPurchasePage() {
  const router = useRouter();
  const [branches, setBranches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [variants, setVariants] = useState([]);
  const [balances, setBalances] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);

  const [q, setQ] = useState('');
  const [cart, setCart] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/purchases?limit=1')
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.ok) {
          const branchList = Array.isArray(json.meta?.branches) ? json.meta.branches : [];
          setBranches(branchList);
          setSuppliers(Array.isArray(json.meta?.suppliers) ? json.meta.suppliers : []);
          setVariants(Array.isArray(json.meta?.variants) ? json.meta.variants : []);
          setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
          setBranchBalances(Array.isArray(json.meta?.branch_balances) ? json.meta.branch_balances : []);
          if (branchList[0]?.id) {
            setForm((prev) => (prev.branch_id ? prev : { ...prev, branch_id: branchList[0].id }));
          }
        } else {
          toast.error(json?.error || 'Could not load purchase data.');
        }
      })
      .catch(() => {
        if (active) toast.error('Network error while loading data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const filteredVariants = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return variants;
    return variants.filter(
      (v) =>
        String(v.product_name || '').toLowerCase().includes(term) ||
        String(v.variant_name || '').toLowerCase().includes(term) ||
        String(v.barcode || '').toLowerCase().includes(term)
    );
  }, [variants, q]);

  function addItem(v) {
    setCart((prev) => {
      const ex = prev.find((i) => i.variant_id === v.variant_id);
      if (ex) {
        return prev.map((i) =>
          i.variant_id === v.variant_id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      const label = `${v.product_name}${v.variant_name && v.variant_name !== 'Default' ? ` · ${v.variant_name}` : ''}`;
      return [
        ...prev,
        {
          variant_id: v.variant_id,
          name: label,
          barcode: v.barcode || '',
          unit_cost: Number(v.cost_price || 0),
          quantity: 1,
        },
      ];
    });
  }

  function handleSearchKeyDown(e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const term = q.trim().toLowerCase();
    if (!term) return;
    const exact = variants.find((v) => String(v.barcode || '').toLowerCase() === term);
    if (exact) {
      addItem(exact);
      setQ('');
      toast.success(`Added ${exact.product_name}`);
    } else if (filteredVariants.length === 1) {
      addItem(filteredVariants[0]);
      setQ('');
      toast.success(`Added ${filteredVariants[0].product_name}`);
    }
  }

  function setQty(id, qty) {
    const next = Math.max(0, Math.floor(Number(qty || 0)));
    setCart((prev) =>
      next === 0
        ? prev.filter((i) => i.variant_id !== id)
        : prev.map((i) => (i.variant_id === id ? { ...i, quantity: next } : i))
    );
  }

  function setUnitCost(id, cost) {
    const next = Math.max(0, Number(cost || 0));
    setCart((prev) => prev.map((i) => (i.variant_id === id ? { ...i, unit_cost: next } : i)));
  }

  const subtotal = cart.reduce((s, i) => s + Number(i.quantity || 0) * Number(i.unit_cost || 0), 0);
  const discountNum = Number(form.discount_amount || 0);
  const taxNum = Number(form.tax_amount || 0);
  const shippingNum = Number(form.shipping_cost || 0);
  const grandTotal = Math.max(subtotal - discountNum + taxNum + shippingNum, 0);

  const branchBalOptions = form.branch_id
    ? branchBalances.filter((bb) => bb.branch_id === form.branch_id)
    : branchBalances;
  const selectedBalance = form.account_target === 'central'
    ? (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0])
    : (form.branch_balance_id ? branchBalances.find((bb) => bb.id === form.branch_balance_id) : branchBalOptions[0] || balances.find((b) => b.is_default) || balances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;

  const paidInputVal = form.paid_amount === '' ? grandTotal : Number(form.paid_amount || 0);
  const effectivePaid = Math.min(paidInputVal, grandTotal > 0 ? grandTotal : paidInputVal);
  const insufficientBalance = effectivePaid > 0 && effectivePaid > availableBalance;

  async function onSubmit(e) {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error('Add at least one product to purchase.');
      return;
    }
    if (!form.branch_id) {
      toast.error('Please select a branch.');
      return;
    }
    if (!form.supplier_id) {
      toast.error('Please select a supplier.');
      return;
    }
    if (insufficientBalance) {
      toast.error(`Insufficient balance. Available: ${fmtMoney(availableBalance)}`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          purchase_date: form.purchase_date || undefined,
          discount_amount: discountNum,
          tax_amount: taxNum,
          shipping_cost: shippingNum,
          paid_amount: effectivePaid,
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          items: cart.map((i) => ({
            variant_id: i.variant_id,
            ordered_quantity: Number(i.quantity),
            unit_cost: Number(i.unit_cost),
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not create purchase.');
        return;
      }

      const createdId = json.data?.id;
      toast.success(`Purchase ${json.data?.purchase_number || ''} saved.`);

      if (createdId) {
        fetch(`/api/admin/purchases/${createdId}`)
          .then((r) => r.json())
          .then((pj) => { if (pj?.ok && pj.data) printPurchaseSlip(pj.data); })
          .catch(() => {});
        router.push(`/admin/purchases/${createdId}`);
      } else {
        router.push('/admin/purchases');
      }
      router.refresh();
    } catch {
      toast.error('Network error while saving purchase.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">New Purchase</h1>
          <p className="panel-subtitle">Scan barcode or click products to add them to the purchase bill.</p>
        </div>
        <Link href="/admin/purchases" className="magic-btn-secondary">
          Back to Purchases
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Left: POS-style searchable product grid */}
        <div className="lg:col-span-2 space-y-4">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search product, variant, or scan barcode (Enter to add)..."
            className="input-style min-w-0"
          />

          {loading ? (
            <div className="py-12 text-center"><span className="loader loader-sm" /></div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredVariants.length === 0 ? (
                <p className="col-span-full text-sm text-[var(--fg-muted)] py-6 text-center">
                  No matching product variants found.
                </p>
              ) : filteredVariants.map((v) => {
                const inCart = cart.find((c) => c.variant_id === v.variant_id);
                return (
                  <button
                    key={v.variant_id}
                    type="button"
                    onClick={() => addItem(v)}
                    className={`magic-card p-3.5 text-left cursor-pointer space-y-1 transition-colors ${
                      inCart ? 'border-[var(--primary)]' : 'hover:border-[var(--primary)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm truncate">
                        {v.product_name}{v.variant_name && v.variant_name !== 'Default' ? ` · ${v.variant_name}` : ''}
                      </p>
                      {inCart ? (
                        <span className="panel-badge shrink-0">{inCart.quantity}×</span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[var(--fg-subtle)] font-mono truncate">{v.barcode || '—'}</p>
                    <div className="flex items-baseline justify-between gap-2 pt-0.5">
                      <p className="text-base font-medium text-[var(--primary)]">
                        {fmtMoney(v.cost_price)}
                      </p>
                      {v.selling_price ? (
                        <span className="text-[11px] text-[var(--fg-subtle)]">Sell: {fmtMoney(v.selling_price)}</span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sticky POS-style Purchase Bill Summary */}
        <form onSubmit={onSubmit} className="panel-card space-y-4 lg:sticky lg:top-6">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
            <h2 className="panel-section-title">Purchase Summary</h2>
            <span className="text-[11px] text-[var(--fg-muted)]">
              Bal: <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span>
            </span>
          </div>

          {/* Cart Items */}
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
            {cart.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)] py-5 text-center">No items added yet.</p>
            ) : cart.map((i) => (
              <div key={i.variant_id} className="rounded-md border border-[var(--border)] p-2.5 space-y-2 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium truncate flex-1">{i.name}</p>
                  <button
                    type="button"
                    onClick={() => setQty(i.variant_id, 0)}
                    className="text-[var(--fg-subtle)] hover:text-rose-600 cursor-pointer shrink-0"
                    aria-label="Remove item"
                  >
                    ×
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[var(--fg-subtle)]">৳</span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={i.unit_cost}
                      onChange={(e) => setUnitCost(i.variant_id, e.target.value)}
                      className="w-20 rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-xs outline-none focus:border-[var(--primary)]"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setQty(i.variant_id, i.quantity - 1)} className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer">−</button>
                    <input
                      type="number"
                      min="1"
                      value={i.quantity}
                      onChange={(e) => setQty(i.variant_id, e.target.value)}
                      className="w-11 text-center rounded border border-[var(--border)] bg-[var(--bg)] py-0.5 text-xs outline-none focus:border-[var(--primary)]"
                    />
                    <button type="button" onClick={() => setQty(i.variant_id, i.quantity + 1)} className="px-2 py-0.5 rounded border border-[var(--border)] cursor-pointer">+</button>
                  </div>
                  <span className="font-medium shrink-0">{fmtMoney(i.quantity * i.unit_cost)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Supplier / Branch / Account Controls */}
          <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                required
                value={form.branch_id}
                onChange={(e) => setForm({ ...form, branch_id: e.target.value, branch_balance_id: '' })}
                className="input-style min-w-0 !py-2 text-xs"
              >
                <option value="">Branch *</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>

              <select
                required
                value={form.supplier_id}
                onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                className="input-style min-w-0 !py-2 text-xs"
              >
                <option value="">Supplier *</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.status_code}
                onChange={(e) => setForm({ ...form, status_code: e.target.value })}
                className="input-style min-w-0 !py-2 text-xs"
              >
                <option value="received">Received</option>
                <option value="ordered">Ordered</option>
                <option value="pending">Pending</option>
                <option value="draft">Draft</option>
              </select>

              <select
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value })}
                className="input-style min-w-0 !py-2 text-xs"
              >
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="rocket">Rocket</option>
                <option value="card">Card</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={form.account_target}
                onChange={(e) => setForm({ ...form, account_target: e.target.value, branch_balance_id: '', balance_id: '' })}
                className="input-style min-w-0 !py-2 text-xs"
              >
                <option value="branch">Branch Balance</option>
                <option value="central">Central Account</option>
              </select>

              {form.account_target === 'branch' ? (
                <select
                  value={form.branch_balance_id}
                  onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })}
                  className="input-style min-w-0 !py-2 text-xs"
                >
                  <option value="">Auto Balance</option>
                  {branchBalOptions.map((bb) => (
                    <option key={bb.id} value={bb.id}>{bb.branch_name} ({fmtMoney(bb.current_balance)})</option>
                  ))}
                </select>
              ) : (
                <select
                  value={form.balance_id}
                  onChange={(e) => setForm({ ...form, balance_id: e.target.value })}
                  className="input-style min-w-0 !py-2 text-xs"
                >
                  <option value="">Default Account</option>
                  {balances.map((b) => (
                    <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                value={form.reference_no}
                onChange={(e) => setForm({ ...form, reference_no: e.target.value })}
                placeholder="Ref / Invoice #"
                className="input-style min-w-0 !py-2 text-xs"
              />
              <input
                type="date"
                value={form.purchase_date}
                onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                className="input-style min-w-0 !py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Discount</label>
                <input type="number" min="0" step="0.01" value={form.discount_amount} onChange={(e) => setForm({ ...form, discount_amount: e.target.value })} className="input-style min-w-0 !py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Tax</label>
                <input type="number" min="0" step="0.01" value={form.tax_amount} onChange={(e) => setForm({ ...form, tax_amount: e.target.value })} className="input-style min-w-0 !py-1.5 text-xs" />
              </div>
              <div>
                <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Shipping</label>
                <input type="number" min="0" step="0.01" value={form.shipping_cost} onChange={(e) => setForm({ ...form, shipping_cost: e.target.value })} className="input-style min-w-0 !py-1.5 text-xs" />
              </div>
            </div>

            <div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.paid_amount}
                onChange={(e) => setForm({ ...form, paid_amount: e.target.value })}
                placeholder={`Paid now (${grandTotal.toFixed(2)})`}
                className="input-style min-w-0 !py-2 text-xs"
              />
              {insufficientBalance ? (
                <p className="text-[11px] text-rose-600 mt-1">Insufficient balance ({fmtMoney(availableBalance)} available).</p>
              ) : null}
            </div>

            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Optional note"
              className="input-style min-w-0 !py-2 text-xs"
            />
          </div>

          <div className="space-y-1 border-t border-[var(--border)] pt-3 text-sm">
            <div className="flex justify-between text-[var(--fg-muted)]">
              <span>Subtotal</span>
              <span>{fmtMoney(subtotal)}</span>
            </div>
            <div className="flex justify-between font-medium text-base">
              <span>Total</span>
              <span className="text-[var(--primary)]">{fmtMoney(grandTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || cart.length === 0 || insufficientBalance}
            className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Complete Purchase'}
          </button>
        </form>
      </div>
    </div>
  );
}
