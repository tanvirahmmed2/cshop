'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminExchangesPage() {
  const [rows, setRows] = useState([]);
  const [maxDays, setMaxDays] = useState(7);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [orderInput, setOrderInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [order, setOrder] = useState(null);
  const [variants, setVariants] = useState([]);
  const [selected, setSelected] = useState({});
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [restockItems, setRestockItems] = useState(true);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/exchanges?q=${encodeURIComponent(search)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.meta?.max_exchange_days) setMaxDays(Number(json.meta.max_exchange_days));
      } else {
        toast.error(json.error || 'Could not load exchanges.');
      }
    } catch {
      toast.error('Network error while loading exchanges.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) loadList(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [loadList]);

  function resetForm() {
    setOrderInput('');
    setOrder(null);
    setVariants([]);
    setSelected({});
    setPaymentMethod('cash');
    setRestockItems(true);
    setReason('');
    setNotes('');
    setFormOpen(false);
  }

  async function lookupOrder(e) {
    if (e?.preventDefault) e.preventDefault();
    if (!orderInput.trim()) return;
    setLookingUp(true);
    setOrder(null);
    setVariants([]);
    setSelected({});
    try {
      const res = await fetch(`/api/admin/exchanges?order_number=${encodeURIComponent(orderInput.trim())}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.order) {
        toast.error(json.error || 'Order not found.');
        return;
      }
      setOrder(json.order);
      setVariants(Array.isArray(json.variants) ? json.variants : []);
      if (json.order.max_exchange_days) setMaxDays(Number(json.order.max_exchange_days));
    } catch {
      toast.error('Network error while looking up order.');
    } finally {
      setLookingUp(false);
    }
  }

  function toggleItem(it) {
    if (Number(it.returnable_quantity || 0) <= 0) return;
    setSelected((prev) => {
      const next = { ...prev };
      if (next[it.id]) {
        delete next[it.id];
      } else {
        next[it.id] = {
          order_item_id: it.id,
          quantity: 1,
          item_condition: 'unopened',
          max: Number(it.returnable_quantity),
          unit_net_price: Number(it.unit_net_price || 0),
          exchange_variant_id: '',
          exchange_quantity: 1,
        };
      }
      return next;
    });
  }

  function updateItem(id, patch) {
    setSelected((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      return { ...prev, [id]: { ...cur, ...patch } };
    });
  }

  const selectedList = Object.values(selected);
  const returnedValue = selectedList.reduce((s, it) => s + it.unit_net_price * Number(it.quantity || 0), 0);
  const exchangeValue = selectedList.reduce((s, it) => {
    const v = variants.find((x) => x.variant_id === it.exchange_variant_id);
    return s + (v ? Number(v.final_price || 0) * Number(it.exchange_quantity || 0) : 0);
  }, 0);
  const diff = Number((exchangeValue - returnedValue).toFixed(2));

  async function submitExchange(e) {
    e.preventDefault();
    if (!order) return;
    if (!order.within_window) {
      toast.error(`Exchange window expired (${order.max_exchange_days} days max).`);
      return;
    }
    if (selectedList.length === 0) {
      toast.error('Select at least one item to exchange.');
      return;
    }
    for (const it of selectedList) {
      if (!it.exchange_variant_id) {
        toast.error('Select a replacement variant for every checked item.');
        return;
      }
      const v = variants.find((x) => x.variant_id === it.exchange_variant_id);
      if (v && Number(it.exchange_quantity) > Number(v.available_stock || 0)) {
        toast.error(`Insufficient stock for ${v.product_name} (available: ${v.available_stock}).`);
        return;
      }
    }
    if (!reason.trim()) {
      toast.error('Please enter an exchange reason.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/exchanges', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: order.id,
          reason: reason.trim(),
          payment_method: paymentMethod,
          restock_items: restockItems,
          notes: notes.trim(),
          items: selectedList.map((it) => ({
            order_item_id: it.order_item_id,
            quantity: Number(it.quantity),
            item_condition: it.item_condition,
            exchange_variant_id: it.exchange_variant_id,
            exchange_quantity: Number(it.exchange_quantity),
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not process exchange.');
        return;
      }
      toast.success(`Exchange ${json.data?.return_number || ''} completed.`);
      resetForm();
      loadList();
    } catch {
      toast.error('Network error while saving exchange.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Exchanges</h1>
          <p className="panel-subtitle">Replace order items with available stock (max {maxDays} day window).</p>
        </div>
        <button
          type="button"
          onClick={formOpen ? resetForm : () => setFormOpen(true)}
          className="magic-btn-primary cursor-pointer"
        >
          {formOpen ? 'Close' : '+ New Exchange'}
        </button>
      </div>

      {formOpen ? (
        <div className="panel-card space-y-4">
          <form onSubmit={lookupOrder} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="Enter Order / Invoice # (e.g. POS-... or ORD-...)"
              className="input-style flex-1 min-w-0"
            />
            <button type="submit" disabled={lookingUp} className="magic-btn-secondary cursor-pointer disabled:opacity-50 shrink-0">
              {lookingUp ? 'Finding...' : 'Find Order'}
            </button>
          </form>

          {order ? (
            <form onSubmit={submitExchange} className="space-y-4 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-mono font-medium">{order.order_number}</span>
                  <span className="text-[var(--fg-muted)]"> · {order.customer_name_snapshot || 'Walk-in'} ({order.customer_phone_snapshot || '—'})</span>
                  {order.branch_name ? <span className="text-xs text-[var(--fg-subtle)]"> · {order.branch_name}</span> : null}
                </div>
                <span className={order.within_window ? 'panel-badge' : 'text-xs text-rose-600 font-medium'}>
                  {order.within_window
                    ? `${order.days_elapsed}/${order.max_exchange_days} days (Eligible)`
                    : `Expired (${order.days_elapsed}/${order.max_exchange_days} days)`}
                </span>
              </div>

              <div className="space-y-2">
                {(order.items || []).map((it) => {
                  const sel = selected[it.id];
                  const disabled = Number(it.returnable_quantity || 0) <= 0;
                  return (
                    <div key={it.id} className={`rounded-md border border-[var(--border)] p-3 space-y-2 ${disabled ? 'opacity-50' : ''}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={disabled}
                            checked={Boolean(sel)}
                            onChange={() => toggleItem(it)}
                          />
                          <span className="font-medium text-sm">
                            {it.product_name}{it.variant_name && it.variant_name !== 'Default' ? ` · ${it.variant_name}` : ''}
                          </span>
                          <span className="text-xs font-mono text-[var(--fg-subtle)]">{it.barcode || ''}</span>
                        </label>
                        <span className="text-xs text-[var(--fg-muted)]">
                          Avail. to exchange: {it.returnable_quantity} · Unit: {fmtMoney(it.unit_net_price)}
                        </span>
                      </div>

                      {sel ? (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2 pt-2 border-t border-[var(--border)]">
                          <div className="md:col-span-2">
                            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Return Qty</label>
                            <input
                              type="number"
                              min="1"
                              max={sel.max}
                              value={sel.quantity}
                              onChange={(e) => updateItem(it.id, { quantity: Math.max(1, Math.min(sel.max, Number(e.target.value || 1))) })}
                              className="input-style !py-1.5 text-xs"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Condition</label>
                            <select
                              value={sel.item_condition}
                              onChange={(e) => updateItem(it.id, { item_condition: e.target.value })}
                              className="input-style !py-1.5 text-xs"
                            >
                              <option value="unopened">Unopened</option>
                              <option value="opened">Opened</option>
                              <option value="damaged">Damaged</option>
                              <option value="defective">Defective</option>
                            </select>
                          </div>
                          <div className="md:col-span-6">
                            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">Replacement Product *</label>
                            <select
                              required
                              value={sel.exchange_variant_id}
                              onChange={(e) => updateItem(it.id, { exchange_variant_id: e.target.value })}
                              className="input-style !py-1.5 text-xs"
                            >
                              <option value="">Select replacement variant...</option>
                              {variants.map((v) => (
                                <option key={v.variant_id} value={v.variant_id} disabled={Number(v.available_stock || 0) <= 0}>
                                  {v.product_name}{v.variant_name && v.variant_name !== 'Default' ? ` · ${v.variant_name}` : ''} — {fmtMoney(v.final_price)} (Stock: {v.available_stock})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[10px] text-[var(--fg-subtle)] mb-0.5">New Qty</label>
                            <input
                              type="number"
                              min="1"
                              value={sel.exchange_quantity}
                              onChange={(e) => updateItem(it.id, { exchange_quantity: Math.max(1, Number(e.target.value || 1)) })}
                              className="input-style !py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="panel-label">Settlement method</label>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="input-style">
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="mobile_banking">Mobile Banking</option>
                    <option value="store_credit">Store Credit</option>
                    <option value="original">Original Method</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="panel-label">Exchange reason *</label>
                  <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Size exchange, color swap..." className="input-style" />
                </div>
                <div className="md:col-span-2">
                  <label className="panel-label">Notes</label>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional internal note" className="input-style" />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={restockItems} onChange={(e) => setRestockItems(e.target.checked)} />
                    Restock non-damaged items
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                <div className="flex flex-wrap gap-4 text-sm">
                  <span className="text-[var(--fg-muted)]">Returned: <strong className="text-[var(--fg)]">{fmtMoney(returnedValue)}</strong></span>
                  <span className="text-[var(--fg-muted)]">Replacement: <strong className="text-[var(--fg)]">{fmtMoney(exchangeValue)}</strong></span>
                  <span>
                    {diff > 0 ? (
                      <>Customer Pays: <strong className="text-[var(--primary)]">{fmtMoney(diff)}</strong></>
                    ) : diff < 0 ? (
                      <>Refund Due: <strong className="text-emerald-600 dark:text-emerald-400">{fmtMoney(Math.abs(diff))}</strong></>
                    ) : (
                      <>Difference: <strong>{fmtMoney(0)}</strong></>
                    )}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={resetForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
                  <button
                    type="submit"
                    disabled={saving || !order.within_window || selectedList.length === 0}
                    className="magic-btn-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? 'Processing...' : 'Process Exchange'}
                  </button>
                </div>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}

      <div className="magic-card p-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search exchange #, order #, customer, phone..."
          className="input-style sm:max-w-sm"
        />
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Exchange #</th>
              <th>Order #</th>
              <th>Customer</th>
              <th>Qty</th>
              <th>New Value</th>
              <th>Difference</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No exchanges found.</td></tr>
            ) : rows.map((r) => {
              const d = Number(r.price_difference || 0);
              return (
                <tr key={r.id}>
                  <td className="font-mono text-xs">{r.return_number}</td>
                  <td className="font-mono text-xs">
                    <Link href={`/admin/orders/${r.order_id}`} className="text-[var(--primary)] hover:underline">{r.order_number}</Link>
                  </td>
                  <td className="text-xs">{r.customer_name_snapshot || '—'}</td>
                  <td className="text-xs tabular-nums">{r.total_qty}</td>
                  <td className="text-xs font-medium tabular-nums">{fmtMoney(r.exchange_total)}</td>
                  <td className={`text-xs font-medium tabular-nums ${d > 0 ? 'text-[var(--primary)]' : d < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                    {d > 0 ? `+${fmtMoney(d)} (Paid)` : d < 0 ? `-${fmtMoney(Math.abs(d))} (Refund)` : fmtMoney(0)}
                  </td>
                  <td><span className="panel-badge capitalize">{r.status}</span></td>
                  <td className="text-xs text-[var(--fg-muted)]">{new Date(r.created_at).toLocaleDateString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
