'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { BiPackage } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';
import { printPurchaseSlip } from '@/lib/slips/purchaseSlip';

const EMPTY_FORM = {
  supplier_id: '',
  status_code: 'received',
  reference_no: '',
  paid_amount: '0',
  account_target: 'branch',
  branch_balance_id: '',
  balance_id: '',
  payment_method: 'cash',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function StaffPurchasesPage() {
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [variants, setVariants] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [balances, setBalances] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/staff/purchases');
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) {
        setRows(Array.isArray(j.data) ? j.data : []);
        setSuppliers(Array.isArray(j.meta?.suppliers) ? j.meta.suppliers : []);
        setVariants(Array.isArray(j.meta?.variants) ? j.meta.variants : []);
        setBranchBalances(Array.isArray(j.meta?.branch_balances) ? j.meta.branch_balances : []);
        setBalances(Array.isArray(j.meta?.balances) ? j.meta.balances : []);
      } else {
        toast.error(j.error || 'Could not load purchases.');
      }
    } catch {
      toast.error('Network error while loading purchases.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) load(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [load]);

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
    setItems((prev) => {
      const ex = prev.find((i) => i.variant_id === v.variant_id);
      if (ex) {
        return prev.map((i) =>
          i.variant_id === v.variant_id ? { ...i, ordered_quantity: i.ordered_quantity + 1 } : i
        );
      }
      const label = `${v.product_name}${v.variant_name && v.variant_name !== 'Default' ? ` · ${v.variant_name}` : ''}`;
      return [
        ...prev,
        {
          variant_id: v.variant_id,
          name: label,
          barcode: v.barcode || '',
          ordered_quantity: 1,
          unit_cost: Number(v.cost_price || 0),
        },
      ];
    });
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setQ('');
    setItems([]);
    setFormOpen(false);
  }

  const grandTotal = items.reduce((s, it) => s + Number(it.ordered_quantity || 0) * Number(it.unit_cost || 0), 0);
  const selectedBalance = form.account_target === 'central'
    ? (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0])
    : (form.branch_balance_id ? branchBalances.find((bb) => bb.id === form.branch_balance_id) : branchBalances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const paidNum = Math.min(Number(form.paid_amount || 0), grandTotal > 0 ? grandTotal : Number(form.paid_amount || 0));
  const insufficientBalance = paidNum > 0 && paidNum > availableBalance;

  async function onSubmit(e) {
    e.preventDefault();
    if (items.length === 0) {
      toast.error('Select at least one product from the list.');
      return;
    }
    if (insufficientBalance) {
      toast.error(`Insufficient balance. Available: ${fmtMoney(availableBalance)}`);
      return;
    }
    setSaving(true);
    try {
      const r = await fetch('/api/staff/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          paid_amount: Number(form.paid_amount || 0),
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
          items: items.map((i) => ({
            variant_id: i.variant_id,
            ordered_quantity: Number(i.ordered_quantity),
            unit_cost: Number(i.unit_cost),
          })),
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) {
        toast.error(j.error || 'Could not create purchase.');
        return;
      }
      toast.success('Purchase recorded.');
      if (j.data?.id) {
        fetch(`/api/staff/purchases/${j.data.id}`)
          .then((pr) => pr.json())
          .then((pj) => { if (pj?.ok && pj.data) printPurchaseSlip(pj.data, { signLabel: 'Staff' }); })
          .catch(() => {});
      }
      closeForm();
      load();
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
          <h1 className="panel-title">Purchases</h1>
          <p className="panel-subtitle">Create branch purchase orders guarded by available account balance.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : () => setFormOpen(true)} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Create Purchase'}
        </button>
      </div>

      {formOpen ? (
        <form onSubmit={onSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">New branch purchase</h2>
            <span className="text-xs text-[var(--fg-muted)]">Available balance: <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span></span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Supplier *</label>
              <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="input-style">
                <option value="">Supplier *</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
              </select>
            </div>
            <div>
              <label className="panel-label">Status</label>
              <select value={form.status_code} onChange={(e) => setForm({ ...form, status_code: e.target.value })} className="input-style">
                <option value="received">Received</option>
                <option value="ordered">Ordered</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Reference #</label>
              <input value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} placeholder="Invoice ref" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Pay from</label>
              <select value={form.account_target} onChange={(e) => setForm({ ...form, account_target: e.target.value, branch_balance_id: '', balance_id: '' })} className="input-style">
                <option value="branch">Branch balance</option>
                <option value="central">Central account</option>
              </select>
            </div>
            {form.account_target === 'branch' ? (
              <div>
                <label className="panel-label">Branch account</label>
                <select value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
                  <option value="">Default branch balance</option>
                  {branchBalances.map((bb) => <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="panel-label">Central account</label>
                <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                  <option value="">Default central account</option>
                  {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="panel-label">Paid amount (৳)</label>
              <input type="number" step="0.01" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="input-style" />
              {insufficientBalance ? <p className="text-[11px] text-rose-600 mt-1">Insufficient balance ({fmtMoney(availableBalance)} available).</p> : null}
            </div>
          </div>

          <div className="space-y-3 border-t border-[var(--border)] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--fg-muted)]">Click a product row to add it</span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search product or barcode..."
                className="input-style !py-1.5 text-xs w-full sm:w-64"
              />
            </div>

            <div className="panel-table-wrap max-h-72 overflow-y-auto">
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
                  {filteredVariants.length === 0 ? (
                    <tr><td colSpan={6} className="panel-empty">No matching products found.</td></tr>
                  ) : filteredVariants.map((v) => {
                    const orig = Number(v.selling_price || 0);
                    const discAmt = Number(v.discount_amount || 0);
                    const finalP = v.final_price !== undefined ? Number(v.final_price) : Math.max(orig - discAmt, 0);
                    const stock = Number(v.available_stock || 0);
                    const inList = items.find((i) => i.variant_id === v.variant_id);
                    const isPct = v.discount_type === 'percentage' && Number(v.discount || 0) > 0;
                    return (
                      <tr
                        key={v.variant_id}
                        onClick={() => addItem(v)}
                        className={`cursor-pointer hover:bg-[var(--bg-subtle,rgba(0,0,0,0.03))] dark:hover:bg-white/5 ${
                          inList ? 'bg-[var(--primary)]/5' : ''
                        }`}
                      >
                        <td>
                          {v.image_url ? (
                            <Image
                              src={v.image_url}
                              alt={v.product_name || 'Product'}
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
                              {v.product_name}
                              {v.variant_name && v.variant_name !== 'Default' ? ` · ${v.variant_name}` : ''}
                            </span>
                            {inList ? <span className="panel-badge shrink-0">{inList.ordered_quantity}×</span> : null}
                          </div>
                          <p className="text-[11px] text-[var(--fg-subtle)] font-mono">
                            {v.barcode || '—'} · Cost: {fmtMoney(v.cost_price)}
                          </p>
                        </td>
                        <td className={`text-right text-sm tabular-nums ${stock <= 0 ? 'text-rose-600' : 'text-[var(--fg)]'}`}>
                          {stock}
                        </td>
                        <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">
                          {fmtMoney(orig)}
                        </td>
                        <td className="text-right text-sm tabular-nums text-[var(--fg-muted)]">
                          {discAmt > 0 ? (
                            <span>
                              {fmtMoney(discAmt)}
                              {isPct ? <span className="block text-[10px] text-[var(--fg-subtle)]">({Number(v.discount)}%)</span> : null}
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

            {items.length > 0 ? (
              <div className="space-y-2 pt-2">
                <p className="text-xs font-medium text-[var(--fg-muted)]">Selected items ({items.length})</p>
                {items.map((it, i) => (
                  <div key={it.variant_id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-md border border-[var(--border)] p-2 text-xs">
                    <div className="md:col-span-5 min-w-0">
                      <p className="font-medium truncate">{it.name}</p>
                      <p className="text-[11px] text-[var(--fg-subtle)] font-mono">{it.barcode || '—'}</p>
                    </div>
                    <div className="md:col-span-2">
                      <input
                        required
                        type="number"
                        min="1"
                        value={it.ordered_quantity}
                        onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, ordered_quantity: Math.max(1, Number(e.target.value || 1)) } : x))}
                        className="input-style !py-1 text-xs"
                        placeholder="Qty"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <input
                        required
                        type="number"
                        step="0.01"
                        min="0"
                        value={it.unit_cost}
                        onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, unit_cost: Number(e.target.value || 0) } : x))}
                        className="input-style !py-1 text-xs"
                        placeholder="Unit cost"
                      />
                    </div>
                    <div className="md:col-span-2 text-right font-medium tabular-nums">
                      {fmtMoney(Number(it.ordered_quantity || 0) * Number(it.unit_cost || 0))}
                    </div>
                    <div className="md:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => setItems((p) => p.filter((_, idx) => idx !== i))}
                        className="text-[var(--fg-subtle)] hover:text-rose-600 cursor-pointer px-1"
                        aria-label="Remove item"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <span className="text-sm font-medium">Total: {fmtMoney(grandTotal)}</span>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving || items.length === 0 || insufficientBalance} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                {saving ? 'Saving...' : 'Save Purchase'}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>PO #</th>
              <th>Supplier</th>
              <th>Date</th>
              <th>Total</th>
              <th>Due</th>
              <th>Payment</th>
              <th>Slip</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No purchases found.</td></tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id}>
                  <td className="font-mono text-xs">{row.purchase_number}</td>
                  <td>{row.supplier_name || '—'}</td>
                  <td className="text-xs text-[var(--fg-muted)]">{row.purchase_date ? String(row.purchase_date).slice(0, 10) : '—'}</td>
                  <td>{fmtMoney(row.total_amount)}</td>
                  <td>{fmtMoney(row.due_amount)}</td>
                  <td><span className="panel-badge capitalize">{String(row.payment_status || '—').replace(/_/g, ' ')}</span></td>
                  <td><button type="button" onClick={() => { fetch(`/api/staff/purchases/${row.id}`).then((r) => r.json()).then((pj) => { if (pj?.ok && pj.data) printPurchaseSlip(pj.data, { signLabel: 'Staff' }); }); }} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">Print Slip</button></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
