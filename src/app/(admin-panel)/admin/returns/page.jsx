'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '@/components/ui/Toaster';

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function AdminReturnsPage() {
  const [rows, setRows] = useState([]);
  const [maxDays, setMaxDays] = useState(7);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [orderInput, setOrderInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [order, setOrder] = useState(null);
  const [selected, setSelected] = useState({});
  const [refundMethod, setRefundMethod] = useState('cash');
  const [restockItems, setRestockItems] = useState(true);
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/returns?q=${encodeURIComponent(search)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        if (json.meta?.max_return_days) setMaxDays(Number(json.meta.max_return_days));
      } else {
        toast.error(json.error || 'Could not load returns.');
      }
    } catch {
      toast.error('Network error while loading returns.');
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
    setSelected({});
    setRefundMethod('cash');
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
    setSelected({});
    try {
      const res = await fetch(`/api/admin/returns?order_number=${encodeURIComponent(orderInput.trim())}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok || !json.order) {
        toast.error(json.error || 'Order not found.');
        return;
      }
      setOrder(json.order);
      if (json.order.max_return_days) setMaxDays(Number(json.order.max_return_days));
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
  const refundTotal = selectedList.reduce((s, it) => s + it.unit_net_price * Number(it.quantity || 0), 0);

  async function submitReturn(e) {
    e.preventDefault();
    if (!order) return;
    if (!order.within_window) {
      toast.error(`Return window expired (${order.max_return_days} days max).`);
      return;
    }
    if (selectedList.length === 0) {
      toast.error('Select at least one item to return.');
      return;
    }
    if (!reason.trim()) {
      toast.error('Please enter a return reason.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          order_id: order.id,
          reason: reason.trim(),
          refund_method: refundMethod,
          restock_items: restockItems,
          notes: notes.trim(),
          items: selectedList.map((it) => ({
            order_item_id: it.order_item_id,
            quantity: Number(it.quantity),
            item_condition: it.item_condition,
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not process return.');
        return;
      }
      toast.success(`Return ${json.data?.return_number || ''} completed.`);
      resetForm();
      loadList();
    } catch {
      toast.error('Network error while saving return.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Returns</h1>
          <p className="panel-subtitle">Process order returns &amp; refunds (max {maxDays} day window).</p>
        </div>
        <button
          type="button"
          onClick={formOpen ? resetForm : () => setFormOpen(true)}
          className="magic-btn-primary cursor-pointer"
        >
          {formOpen ? 'Close' : '+ New Return'}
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
            <form onSubmit={submitReturn} className="space-y-4 border-t border-[var(--border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <div>
                  <span className="font-mono font-medium">{order.order_number}</span>
                  <span className="text-[var(--fg-muted)]"> · {order.customer_name_snapshot || 'Walk-in'} ({order.customer_phone_snapshot || '—'})</span>
                  {order.branch_name ? <span className="text-xs text-[var(--fg-subtle)]"> · {order.branch_name}</span> : null}
                </div>
                <span className={order.within_window ? 'panel-badge' : 'text-xs text-rose-600 font-medium'}>
                  {order.within_window
                    ? `${order.days_elapsed}/${order.max_return_days} days (Eligible)`
                    : `Expired (${order.days_elapsed}/${order.max_return_days} days)`}
                </span>
              </div>

              <div className="panel-table-wrap">
                <table className="panel-table">
                  <thead>
                    <tr>
                      <th className="w-10">Pick</th>
                      <th>Item</th>
                      <th className="text-right">Ordered</th>
                      <th className="text-right">Returnable</th>
                      <th className="text-right">Unit Net</th>
                      <th className="w-24">Qty</th>
                      <th className="w-36">Condition</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.items || []).map((it) => {
                      const sel = selected[it.id];
                      const disabled = Number(it.returnable_quantity || 0) <= 0;
                      return (
                        <tr key={it.id} className={disabled ? 'opacity-50' : ''}>
                          <td>
                            <input
                              type="checkbox"
                              disabled={disabled}
                              checked={Boolean(sel)}
                              onChange={() => toggleItem(it)}
                              className="cursor-pointer"
                            />
                          </td>
                          <td>
                            <p className="font-medium text-sm">
                              {it.product_name}{it.variant_name && it.variant_name !== 'Default' ? ` · ${it.variant_name}` : ''}
                            </p>
                            <p className="text-[11px] font-mono text-[var(--fg-subtle)]">{it.barcode || '—'}</p>
                          </td>
                          <td className="text-right text-sm tabular-nums">{it.quantity}</td>
                          <td className="text-right text-sm tabular-nums">{it.returnable_quantity}</td>
                          <td className="text-right text-sm tabular-nums">{fmtMoney(it.unit_net_price)}</td>
                          <td>
                            {sel ? (
                              <input
                                type="number"
                                min="1"
                                max={sel.max}
                                value={sel.quantity}
                                onChange={(e) => updateItem(it.id, { quantity: Math.max(1, Math.min(sel.max, Number(e.target.value || 1))) })}
                                className="input-style !py-1 text-xs"
                              />
                            ) : '—'}
                          </td>
                          <td>
                            {sel ? (
                              <select
                                value={sel.item_condition}
                                onChange={(e) => updateItem(it.id, { item_condition: e.target.value })}
                                className="input-style !py-1 text-xs"
                              >
                                <option value="unopened">Unopened</option>
                                <option value="opened">Opened</option>
                                <option value="damaged">Damaged</option>
                                <option value="defective">Defective</option>
                              </select>
                            ) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="panel-label">Refund method</label>
                  <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)} className="input-style">
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="mobile_banking">Mobile Banking</option>
                    <option value="store_credit">Store Credit</option>
                    <option value="original">Original Method</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="panel-label">Return reason *</label>
                  <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Defective item, wrong size..." className="input-style" />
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
                <div className="text-sm">
                  Refund Total: <span className="text-lg font-medium text-[var(--primary)]">{fmtMoney(refundTotal)}</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={resetForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
                  <button
                    type="submit"
                    disabled={saving || !order.within_window || selectedList.length === 0}
                    className="magic-btn-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {saving ? 'Processing...' : 'Process Return'}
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
          placeholder="Search return #, order #, customer, phone..."
          className="input-style sm:max-w-sm"
        />
      </div>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Return #</th>
              <th>Order #</th>
              <th>Customer</th>
              <th>Qty</th>
              <th>Refund</th>
              <th>Method</th>
              <th>Status</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="panel-empty">No returns found.</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id}>
                <td className="font-mono text-xs">{r.return_number}</td>
                <td className="font-mono text-xs">
                  <Link href={`/admin/orders/${r.order_id}`} className="text-[var(--primary)] hover:underline">{r.order_number}</Link>
                </td>
                <td className="text-xs">{r.customer_name_snapshot || '—'}</td>
                <td className="text-xs tabular-nums">{r.total_qty}</td>
                <td className="text-xs font-medium tabular-nums">{fmtMoney(r.refund_amount)}</td>
                <td className="text-xs capitalize">{String(r.refund_method || '—').replace(/_/g, ' ')}</td>
                <td><span className="panel-badge capitalize">{r.status}</span></td>
                <td className="text-xs text-[var(--fg-muted)]">{new Date(r.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
