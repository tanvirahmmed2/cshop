'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminPurchasesPage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [variants, setVariants] = useState([]);
  const [form, setForm] = useState({ branch_id: '', supplier_id: '', status_code: 'received', reference_no: '', paid_amount: 0, payment_method: 'cash', notes: '' });
  const [items, setItems] = useState([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/purchases');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(json.data || []);
        setBranches(json.meta?.branches || []);
        setSuppliers(json.meta?.suppliers || []);
        setVariants(json.meta?.variants || []);
      } else setError(json.error || 'Could not load purchases.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  function onVariantChange(idx, variantId) {
    const v = variants.find((x) => x.variant_id === variantId);
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, variant_id: variantId, unit_cost: v ? Number(v.cost_price || 0) : it.unit_cost } : it)));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const res = await fetch('/api/admin/purchases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        paid_amount: Number(form.paid_amount || 0),
        items: items.map((it) => ({
          variant_id: it.variant_id,
          ordered_quantity: Number(it.ordered_quantity),
          unit_cost: Number(it.unit_cost),
        })),
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not create purchase.'); return; }
    setNotice(`Purchase ${json.data.purchase_number} saved and branch stock updated.`);
    setItems([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
    load();
  }

  const grandTotal = items.reduce((s, it) => s + Number(it.ordered_quantity || 0) * Number(it.unit_cost || 0), 0);

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Purchases</h1>
        <p className="text-sm text-[var(--fg-muted)]">Select a branch and product variants to receive stock directly into branch inventory.</p>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-4">
        <h2 className="font-semibold">Create Purchase</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select required value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} className="input-style min-w-0">
            <option value="">Assign Branch *</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
          </select>
          <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="input-style min-w-0">
            <option value="">Select Supplier *</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}
          </select>
          <select value={form.status_code} onChange={(e) => setForm({ ...form, status_code: e.target.value })} className="input-style min-w-0">
            <option value="received">Received (add to branch stock)</option>
            <option value="ordered">Ordered (pending delivery)</option>
            <option value="pending">Pending</option>
          </select>
          <input placeholder="Reference / Invoice No" value={form.reference_no} onChange={(e) => setForm({ ...form, reference_no: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Paid Amount" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: Number(e.target.value) })} className="input-style min-w-0" />
          <select value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })} className="input-style min-w-0">
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
          </select>
        </div>

        <div className="space-y-2 border-t border-[var(--border)] pt-3">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium">Product Variants</span>
            <button type="button" onClick={() => setItems((p) => [...p, { variant_id: '', ordered_quantity: 1, unit_cost: 0 }])} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">+ Add Line</button>
          </div>
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-4 gap-2">
              <select required value={it.variant_id} onChange={(e) => onVariantChange(i, e.target.value)} className="input-style min-w-0 md:col-span-2">
                <option value="">Select Product Variant *</option>
                {variants.map((v) => <option key={v.variant_id} value={v.variant_id}>{v.product_name} — {v.variant_name} ({v.sku})</option>)}
              </select>
              <input required type="number" min="1" placeholder="Qty" value={it.ordered_quantity} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, ordered_quantity: Number(e.target.value) } : x))} className="input-style min-w-0" />
              <input required type="number" step="0.01" placeholder="Unit Cost" value={it.unit_cost} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, unit_cost: Number(e.target.value) } : x))} className="input-style min-w-0" />
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-sm font-semibold">Total: ৳{grandTotal.toFixed(2)}</span>
          <button type="submit" className="magic-btn-primary cursor-pointer">Save Purchase</button>
        </div>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Purchase #</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Total / Paid / Due</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={6} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((pu) => (
                <tr key={pu.id}>
                  <td className="px-4 py-3 font-mono text-xs">{pu.purchase_number}</td>
                  <td className="px-4 py-3">{pu.branch_name || '—'}</td>
                  <td className="px-4 py-3">{pu.supplier_name || '—'}</td>
                  <td className="px-4 py-3"><span className="magic-pill magic-pill-secondary capitalize">{pu.status_name || pu.status_code}</span></td>
                  <td className="px-4 py-3 text-xs">৳{Number(pu.total_amount).toFixed(2)} / ৳{Number(pu.paid_amount).toFixed(2)} / ৳{Number(pu.due_amount).toFixed(2)}</td>
                  <td className="px-4 py-3 text-xs text-[var(--fg-muted)]">{String(pu.purchase_date || '').slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
