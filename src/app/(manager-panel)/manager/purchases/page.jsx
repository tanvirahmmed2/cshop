'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerPurchasesPage() {
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [variants, setVariants] = useState([]);
  const [form, setForm] = useState({ supplier_id: '', status_code: 'received', reference_no: '', paid_amount: 0 });
  const [items, setItems] = useState([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const r = await fetch('/api/manager/purchases');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setRows(j.data || []); setSuppliers(j.meta?.suppliers || []); setVariants(j.meta?.variants || []); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const r = await fetch('/api/manager/purchases', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, paid_amount: Number(form.paid_amount || 0), items: items.map((i) => ({ ...i, ordered_quantity: Number(i.ordered_quantity), unit_cost: Number(i.unit_cost) })) }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) { setError(j.error || 'Could not create purchase.'); return; }
    setNotice('Purchase recorded and branch stock updated.');
    setItems([{ variant_id: '', ordered_quantity: 1, unit_cost: 0 }]);
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Branch Purchases</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="input-style min-w-0"><option value="">Supplier *</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.company_name}</option>)}</select>
          <select value={form.status_code} onChange={(e) => setForm({ ...form, status_code: e.target.value })} className="input-style min-w-0"><option value="received">Received</option><option value="ordered">Ordered</option><option value="pending">Pending</option></select>
          <input type="number" step="0.01" placeholder="Paid Amount" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: Number(e.target.value) })} className="input-style min-w-0" />
        </div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select required value={it.variant_id} onChange={(e) => { const v = variants.find((x) => x.variant_id === e.target.value); setItems((p) => p.map((x, idx) => idx === i ? { ...x, variant_id: e.target.value, unit_cost: v ? Number(v.cost_price || 0) : 0 } : x)); }} className="input-style min-w-0 md:col-span-2"><option value="">Select Product Variant *</option>{variants.map((v) => <option key={v.variant_id} value={v.variant_id}>{v.product_name} — {v.variant_name} ({v.sku})</option>)}</select>
            <input required type="number" min="1" value={it.ordered_quantity} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, ordered_quantity: Number(e.target.value) } : x))} className="input-style min-w-0" />
            <input required type="number" step="0.01" value={it.unit_cost} onChange={(e) => setItems((p) => p.map((x, idx) => idx === i ? { ...x, unit_cost: Number(e.target.value) } : x))} className="input-style min-w-0" />
          </div>
        ))}
        <div className="flex justify-between">
          <button type="button" onClick={() => setItems((p) => [...p, { variant_id: '', ordered_quantity: 1, unit_cost: 0 }])} className="magic-btn-secondary cursor-pointer">+ Add Variant</button>
          <button type="submit" className="magic-btn-primary cursor-pointer">Save Purchase</button>
        </div>
      </form>
      <div className="magic-card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]"><tr><th className="px-4 py-3">Purchase #</th><th className="px-4 py-3">Supplier</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Due</th></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">{rows.map((p) => (<tr key={p.id}><td className="px-4 py-2.5 font-mono text-xs">{p.purchase_number}</td><td className="px-4 py-2.5">{p.supplier_name}</td><td className="px-4 py-2.5 text-xs">{p.status_name}</td><td className="px-4 py-2.5">৳{Number(p.total_amount).toFixed(2)}</td><td className="px-4 py-2.5">৳{Number(p.due_amount).toFixed(2)}</td></tr>))}</tbody>
        </table>
      </div>
    </div>
  );
}
