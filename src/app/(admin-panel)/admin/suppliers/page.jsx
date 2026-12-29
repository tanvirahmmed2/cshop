'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminSuppliersPage() {
  const [rows, setRows] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ company_name: '', contact_person: '', phone: '', email: '', city: '', opening_balance: 0, notes: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/suppliers');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load suppliers.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(''); setNotice('');
    const url = editingId ? `/api/admin/suppliers/${editingId}` : '/api/admin/suppliers';
    const res = await fetch(url, { method: editingId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Save failed.'); return; }
    setNotice(editingId ? 'Supplier updated.' : 'Supplier created.');
    setEditingId(null);
    setForm({ company_name: '', contact_person: '', phone: '', email: '', city: '', opening_balance: 0, notes: '' });
    load();
  }

  async function remove(id) {
    await fetch(`/api/admin/suppliers?id=${id}`, { method: 'DELETE' });
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Suppliers</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <h2 className="font-semibold">{editingId ? 'Update Supplier' : 'Create Supplier'}</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Company Name *" value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Contact Person" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="input-style min-w-0" />
          <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
          <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style min-w-0" />
          <input type="number" step="0.01" placeholder="Opening Balance" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: Number(e.target.value) })} className="input-style min-w-0" />
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">{editingId ? 'Update Supplier' : 'Create Supplier'}</button>
      </form>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-muted)] text-xs uppercase text-[var(--fg-muted)] border-b border-[var(--border)]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Balance</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? <tr><td colSpan={5} className="px-4 py-8 text-center"><span className="loader loader-sm" /></td></tr> : rows.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-3 font-mono text-xs">{s.supplier_code}</td>
                  <td className="px-4 py-3 font-medium">{s.company_name}</td>
                  <td className="px-4 py-3 text-xs">{s.contact_person || '—'} · {s.phone || '—'}</td>
                  <td className="px-4 py-3">৳{Number(s.current_balance || 0).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button type="button" onClick={() => { setEditingId(s.id); setForm({ company_name: s.company_name, contact_person: s.contact_person || '', phone: s.phone || '', email: s.email || '', city: s.city || '', opening_balance: s.opening_balance || 0, notes: s.notes || '' }); }} className="text-xs text-[var(--primary)] cursor-pointer hover:underline">Edit</button>
                    <button type="button" onClick={() => remove(s.id)} className="text-xs text-rose-700 cursor-pointer hover:underline">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
