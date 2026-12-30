'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY_FORM = {
  branch_id: '',
  supplier_id: '',
  status_code: 'received',
  reference_no: '',
  paid_amount: '0',
  account_target: 'branch',
  branch_balance_id: '',
  balance_id: '',
  payment_method: 'cash',
  notes: '',
};

const fmtMoney = (v) => `৳${Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

export default function AdminPurchasesPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [variants, setVariants] = useState([]);
  const [balances, setBalances] = useState([]);
  const [branchBalances, setBranchBalances] = useState([]);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [items, setItems] = useState([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/purchases');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setBranches(Array.isArray(json.meta?.branches) ? json.meta.branches : []);
        setSuppliers(Array.isArray(json.meta?.suppliers) ? json.meta.suppliers : []);
        setVariants(Array.isArray(json.meta?.variants) ? json.meta.variants : []);
        setBalances(Array.isArray(json.meta?.balances) ? json.meta.balances : []);
        setBranchBalances(Array.isArray(json.meta?.branch_balances) ? json.meta.branch_balances : []);
      } else {
        toast.error(json.error || 'Could not load purchases.');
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

  function onVariantChange(idx, variantId) {
    const v = variants.find((x) => x.variant_id === variantId);
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, variant_id: variantId, unit_cost: v ? Number(v.cost_price || 0) : it.unit_cost } : it)));
  }

  function closeForm() {
    setForm(EMPTY_FORM);
    setItems([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
    setFormOpen(false);
  }

  const grandTotal = items.reduce((s, it) => s + Number(it.ordered_quantity || 0) * Number(it.unit_cost || 0), 0);
  const branchBalOptions = form.branch_id ? branchBalances.filter((bb) => bb.branch_id === form.branch_id) : branchBalances;
  const selectedBalance = form.account_target === 'central'
    ? (form.balance_id ? balances.find((b) => b.id === form.balance_id) : balances.find((b) => b.is_default) || balances[0])
    : (form.branch_balance_id ? branchBalances.find((bb) => bb.id === form.branch_balance_id) : branchBalOptions[0] || balances.find((b) => b.is_default) || balances[0]);
  const availableBalance = selectedBalance ? Number(selectedBalance.current_balance || 0) : 0;
  const paidNum = Math.min(Number(form.paid_amount || 0), grandTotal > 0 ? grandTotal : Number(form.paid_amount || 0));
  const insufficientBalance = paidNum > 0 && paidNum > availableBalance;

  async function onSubmit(e) {
    e.preventDefault();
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
          paid_amount: Number(form.paid_amount || 0),
          balance_id: form.account_target === 'central' ? (form.balance_id || null) : null,
          branch_balance_id: form.account_target === 'branch' ? (form.branch_balance_id || null) : null,
          items: items.map((it) => ({
            variant_id: it.variant_id,
            ordered_quantity: Number(it.ordered_quantity),
            unit_cost: Number(it.unit_cost),
          })),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not create purchase.');
        return;
      }
      toast.success(`Purchase ${json.data.purchase_number} saved.`);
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
          <p className="panel-subtitle">Receive supplier stock into branch inventory with balance-guarded outflows.</p>
        </div>
        <button type="button" onClick={formOpen ? closeForm : () => setFormOpen(true)} className="magic-btn-primary cursor-pointer">
          {formOpen ? 'Close' : '+ Create Purchase'}
        </button>
      </div>

      {formOpen ? (
        <form onSubmit={onSubmit} className="panel-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
            <h2 className="text-sm font-medium">Create purchase</h2>
            <span className="text-xs text-[var(--fg-muted)]">Available balance: <span className="font-medium text-[var(--fg)]">{fmtMoney(availableBalance)}</span></span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Branch *</label>
              <select required value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value, branch_balance_id: '' })} className="input-style">
                <option value="">Assign Branch *</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
              </select>
            </div>
            <div>
              <label className="panel-label">Supplier *</label>
              <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="input-style">
                <option value="">Select Supplier *</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
              </select>
            </div>
            <div>
              <label className="panel-label">Status</label>
              <select value={form.status_code} onChange={(e) => setForm({ ...form, status_code: e.target.value })} className="input-style">
                <option value="received">Received (add to branch stock)</option>
                <option value="ordered">Ordered (pending delivery)</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Reference / Invoice #</label>
              <input placeholder="Invoice number" value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Pay from</label>
              <select value={form.account_target} onChange={(e) => setForm({ ...form, account_target: e.target.value, balance_id: '', branch_balance_id: '' })} className="input-style">
                <option value="branch">Branch balance</option>
                <option value="central">Central account</option>
              </select>
            </div>
            {form.account_target === 'central' ? (
              <div>
                <label className="panel-label">Central account</label>
                <select value={form.balance_id} onChange={(e) => setForm({ ...form, balance_id: e.target.value })} className="input-style">
                  <option value="">Default active account</option>
                  {balances.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmtMoney(b.current_balance)})</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="panel-label">Branch balance</label>
                <select value={form.branch_balance_id} onChange={(e) => setForm({ ...form, branch_balance_id: e.target.value })} className="input-style">
                  <option value="">Auto (selected branch / default)</option>
                  {branchBalOptions.map((bb) => <option key={bb.id} value={bb.id}>{bb.branch_name} · {bb.currency} ({fmtMoney(bb.current_balance)})</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="panel-label">Paid amount (৳)</label>
              <input type="number" step="0.01" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="input-style" />
              {insufficientBalance ? <p className="text-[11px] text-rose-600 mt-1">Insufficient balance ({fmtMoney(availableBalance)} available).</p> : null}
            </div>
            <div>
              <label className="panel-label">Payment method</label>
              <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style">
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="bkash">bKash</option>
                <option value="nagad">Nagad</option>
                <option value="card">Card</option>
              </select>
            </div>
            <div>
              <label className="panel-label">Notes</label>
              <input placeholder="Optional notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-style" />
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-medium text-[var(--fg-muted)]">Product variants</span>
              <button type="button" onClick={() => setItems((p) => [...p, { variant_id: '', ordered_quantity: 1, unit_cost: 0 }])} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">+ Add line</button>
            </div>
            {items.map((it, i) => (
              <div key={i} className="grid grid-cols-1 md:grid-cols-4 gap-2">
                <select required value={it.variant_id} onChange={(e) => onVariantChange(i, e.target.value)} className="input-style md:col-span-2">
                  <option value="">Select Product Variant *</option>
                  {variants.map((v) => <option key={v.variant_id} value={v.variant_id}>{v.product_name} — {v.variant_name}</option>)}
                </select>
                <input required type="number" min="1" placeholder="Qty" value={it.ordered_quantity} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, ordered_quantity: Number(e.target.value) } : x))} className="input-style" />
                <input required type="number" step="0.01" min="0" placeholder="Unit Cost" value={it.unit_cost} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, unit_cost: Number(e.target.value) } : x))} className="input-style" />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
            <span className="text-sm font-medium">Total: {fmtMoney(grandTotal)}</span>
            <div className="flex gap-2">
              <button type="button" onClick={closeForm} className="magic-btn-secondary cursor-pointer">Cancel</button>
              <button type="submit" disabled={saving || insufficientBalance} className="magic-btn-primary cursor-pointer disabled:opacity-60">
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
              <th>Purchase #</th>
              <th>Branch</th>
              <th>Supplier</th>
              <th>Status</th>
              <th>Total / Paid / Due</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="panel-empty">No purchases found.</td></tr>
            ) : (
              rows.map((pu) => (
                <tr key={pu.id}>
                  <td className="font-mono text-xs">{pu.purchase_number}</td>
                  <td>{pu.branch_name || '—'}</td>
                  <td>{pu.supplier_name || '—'}</td>
                  <td><span className="panel-badge capitalize">{pu.status_name || pu.status_code}</span></td>
                  <td className="text-xs">{fmtMoney(pu.total_amount)} / {fmtMoney(pu.paid_amount)} / {fmtMoney(pu.due_amount)}</td>
                  <td className="text-xs text-[var(--fg-muted)] whitespace-nowrap">{String(pu.purchase_date || '').slice(0, 10)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
