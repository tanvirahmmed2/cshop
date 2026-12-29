'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY = {
  company_name: '',
  contact_person: '',
  email: '',
  phone: '',
  alt_phone: '',
  tax_id: '',
  address_line_1: '',
  address_line_2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'Bangladesh',
  payment_terms_days: 0,
  opening_balance: 0,
  bank_name: '',
  account_name: '',
  account_number: '',
  branch_name: '',
  routing_number: '',
  notes: '',
  is_active: true,
};

export default function ManagerSuppliersPage() {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await fetch(`/api/manager/suppliers?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setRows(Array.isArray(json.data) ? json.data : []);
        setTotalPages(json.meta?.totalPages || 1);
      } else {
        setRows([]);
        setError(json.error || 'Could not load suppliers.');
      }
    } catch {
      setError('Network error while loading suppliers.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) load();
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [load]);

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const bank_details = {};
      if (form.bank_name.trim()) bank_details.bank_name = form.bank_name.trim();
      if (form.account_name.trim()) bank_details.account_name = form.account_name.trim();
      if (form.account_number.trim()) bank_details.account_number = form.account_number.trim();
      if (form.branch_name.trim()) bank_details.branch_name = form.branch_name.trim();
      if (form.routing_number.trim()) bank_details.routing_number = form.routing_number.trim();

      const payload = {
        company_name: form.company_name,
        contact_person: form.contact_person,
        email: form.email,
        phone: form.phone,
        alt_phone: form.alt_phone,
        tax_id: form.tax_id,
        address_line_1: form.address_line_1,
        address_line_2: form.address_line_2,
        city: form.city,
        state: form.state,
        postal_code: form.postal_code,
        country: form.country || 'Bangladesh',
        payment_terms_days: Number(form.payment_terms_days || 0),
        opening_balance: Number(form.opening_balance || 0),
        bank_details,
        notes: form.notes,
        is_active: Boolean(form.is_active),
      };

      const url = editingId ? `/api/manager/suppliers/${editingId}` : '/api/manager/suppliers';
      const res = await fetch(url, {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not save supplier.';
        setError(msg);
        toast.error(msg);
        return;
      }
      const okMsg = editingId ? 'Supplier updated.' : 'Supplier created.';
      setNotice(okMsg);
      toast.success(okMsg);
      resetForm();
      load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id, name) {
    if (!window.confirm(`Delete supplier "${name}"?`)) return;
    const res = await fetch(`/api/manager/suppliers?id=${id}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      const msg = json.error || 'Could not delete supplier.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setNotice('Supplier deleted.');
    toast.success('Supplier deleted.');
    if (editingId === id) resetForm();
    load();
  }

  function startEdit(s) {
    const bank = s.bank_details || {};
    setEditingId(s.id);
    setForm({
      company_name: s.company_name || '',
      contact_person: s.contact_person || '',
      email: s.email || '',
      phone: s.phone || '',
      alt_phone: s.alt_phone || '',
      tax_id: s.tax_id || '',
      address_line_1: s.address_line_1 || '',
      address_line_2: s.address_line_2 || '',
      city: s.city || '',
      state: s.state || '',
      postal_code: s.postal_code || '',
      country: s.country || 'Bangladesh',
      payment_terms_days: s.payment_terms_days ?? 0,
      opening_balance: s.opening_balance ?? 0,
      bank_name: bank.bank_name || '',
      account_name: bank.account_name || '',
      account_number: bank.account_number || '',
      branch_name: bank.branch_name || '',
      routing_number: bank.routing_number || '',
      notes: s.notes || '',
      is_active: s.is_active !== false,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">Suppliers</h1>
          <p className="panel-subtitle">Manage supplier contacts, addresses, payment terms, and bank details.</p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          placeholder="Search suppliers..."
          className="input-style min-w-0 sm:w-64"
        />
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}
      {notice ? <div className="panel-alert-success">{notice}</div> : null}

      <form onSubmit={onSubmit} className="panel-card space-y-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="panel-section-title">{editingId ? 'Edit supplier' : 'New supplier'}</h2>
          {editingId ? (
            <button type="button" onClick={resetForm} className="text-xs text-[var(--fg-muted)] hover:underline cursor-pointer">
              Cancel
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="panel-label">Company name *</label>
            <input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Contact person</label>
            <input value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Email</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Phone</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Alt phone</label>
            <input value={form.alt_phone} onChange={(e) => setForm({ ...form, alt_phone: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Tax ID / BIN</label>
            <input value={form.tax_id} onChange={(e) => setForm({ ...form, tax_id: e.target.value })} className="input-style min-w-0" />
          </div>
          <div className="md:col-span-2">
            <label className="panel-label">Address line 1</label>
            <input value={form.address_line_1} onChange={(e) => setForm({ ...form, address_line_1: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Address line 2</label>
            <input value={form.address_line_2} onChange={(e) => setForm({ ...form, address_line_2: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">City</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">State / Division</label>
            <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-style min-w-0" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="panel-label">Postal code</label>
              <input value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="input-style min-w-0" />
            </div>
            <div>
              <label className="panel-label">Country</label>
              <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="input-style min-w-0" />
            </div>
          </div>
          <div>
            <label className="panel-label">Payment terms (days)</label>
            <input type="number" min="0" value={form.payment_terms_days} onChange={(e) => setForm({ ...form, payment_terms_days: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Opening balance (৳)</label>
            <input type="number" step="0.01" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Bank name</label>
            <input value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Account name</label>
            <input value={form.account_name} onChange={(e) => setForm({ ...form, account_name: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Account number</label>
            <input value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Bank branch</label>
            <input value={form.branch_name} onChange={(e) => setForm({ ...form, branch_name: e.target.value })} className="input-style min-w-0" />
          </div>
          <div>
            <label className="panel-label">Routing number</label>
            <input value={form.routing_number} onChange={(e) => setForm({ ...form, routing_number: e.target.value })} className="input-style min-w-0" />
          </div>
          <div className="md:col-span-2">
            <label className="panel-label">Notes</label>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="input-style min-w-0" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[var(--fg-muted)] cursor-pointer">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
            Active
          </label>
          <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer disabled:opacity-60">
            {saving ? 'Saving...' : editingId ? 'Update supplier' : 'Create supplier'}
          </button>
        </div>
      </form>

      <div className="panel-table-wrap">
        <table className="panel-table">
          <thead>
            <tr>
              <th>Company</th>
              <th>Contact</th>
              <th>Location</th>
              <th>Terms</th>
              <th>Balance</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="panel-empty"><span className="loader loader-sm" /></td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="panel-empty">No suppliers found.</td></tr>
            ) : (
              rows.map((s) => (
                <tr key={s.id}>
                  <td className="font-medium">
                    {s.company_name}
                    {s.tax_id ? <p className="text-xs font-normal text-[var(--fg-subtle)]">BIN: {s.tax_id}</p> : null}
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">
                    <p>{s.contact_person || '—'}</p>
                    <p>{s.phone || s.email || '—'}</p>
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">
                    {[s.city, s.country].filter(Boolean).join(', ') || '—'}
                  </td>
                  <td className="text-xs text-[var(--fg-muted)]">{s.payment_terms_days ?? 0}d</td>
                  <td className="text-sm">৳{Number(s.current_balance || 0).toLocaleString()}</td>
                  <td><span className="panel-badge">{s.is_active ? 'Active' : 'Inactive'}</span></td>
                  <td className="text-right whitespace-nowrap space-x-3">
                    <button type="button" onClick={() => startEdit(s)} className="text-xs text-[var(--primary)] hover:underline cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => remove(s.id, s.company_name)} className="text-xs text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Prev</button>
            <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="magic-btn-secondary py-1 px-3 text-xs disabled:opacity-40 cursor-pointer">Next</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
