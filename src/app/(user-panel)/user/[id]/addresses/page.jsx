'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const EMPTY = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  address_line_1: '',
  address_line_2: '',
  city: 'Dhaka',
  state: '',
  postal_code: '',
  country: 'Bangladesh',
  is_default_shipping: true,
};

export default function UserAddressesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/user/addresses');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  function resetAndClose() {
    setForm(EMPTY);
    setEditingId(null);
    setFormOpen(false);
  }

  function openEdit(a) {
    setEditingId(a.id);
    setForm({
      label: a.label || 'Home',
      recipient_name: a.recipient_name || '',
      phone: a.phone || '',
      address_line_1: a.address_line_1 || '',
      address_line_2: a.address_line_2 || '',
      city: a.city || '',
      state: a.state || '',
      postal_code: a.postal_code || '',
      country: a.country || 'Bangladesh',
      is_default_shipping: Boolean(a.is_default_shipping),
    });
    setFormOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/user/addresses', {
        method: editingId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { ...form, id: editingId } : form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not save address.');
        return;
      }
      toast.success(editingId ? 'Address updated.' : 'Address added.');
      resetAndClose();
      load();
    } catch {
      toast.error('Network error.');
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    const res = await fetch(`/api/user/addresses?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) return toast.error(json.error || 'Could not delete address.');
    toast.success('Address deleted.');
    load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="panel-title">Saved Addresses</h1>
          <p className="text-sm text-[var(--fg-muted)]">Manage delivery addresses for faster checkout.</p>
        </div>
        <button
          type="button"
          onClick={() => (formOpen ? resetAndClose() : (setEditingId(null), setForm(EMPTY), setFormOpen(true)))}
          className="magic-btn-primary text-xs cursor-pointer"
        >
          {formOpen ? 'Close Form' : 'Add Address'}
        </button>
      </div>

      {formOpen ? (
        <form onSubmit={save} className="magic-card p-4 space-y-3">
          <h2 className="text-sm font-medium">{editingId ? 'Edit Address' : 'New Delivery Address'}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">Label *</label>
              <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Home / Office" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Recipient name *</label>
              <input required value={form.recipient_name} onChange={(e) => setForm({ ...form, recipient_name: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Phone *</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="01XXXXXXXXX" className="input-style" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="panel-label">Address line 1 *</label>
              <input required value={form.address_line_1} onChange={(e) => setForm({ ...form, address_line_1: e.target.value })} placeholder="House, road, area" className="input-style" />
            </div>
            <div>
              <label className="panel-label">Address line 2</label>
              <input value={form.address_line_2} onChange={(e) => setForm({ ...form, address_line_2: e.target.value })} placeholder="Apartment, landmark (optional)" className="input-style" />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="panel-label">City *</label>
              <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Area / District</label>
              <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-style" />
            </div>
            <div>
              <label className="panel-label">Postal code</label>
              <input value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="input-style" />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={form.is_default_shipping} onChange={(e) => setForm({ ...form, is_default_shipping: e.target.checked })} />
            Set as default shipping address
          </label>
          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <button type="button" onClick={resetAndClose} className="rounded-md border border-[var(--border)] px-3 py-1.5 text-xs cursor-pointer">Cancel</button>
            <button type="submit" disabled={saving} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">{saving ? 'Saving...' : 'Save Address'}</button>
          </div>
        </form>
      ) : null}

      {loading ? (
        <div className="py-10 text-center"><span className="loader loader-sm" /></div>
      ) : rows.length === 0 ? (
        <div className="magic-card p-6 text-sm text-[var(--fg-muted)]">No saved addresses yet.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((a) => (
            <div key={a.id} className="magic-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{a.label}</span>
                  {a.is_default_shipping ? <span className="text-[11px] rounded border border-[var(--primary)] text-[var(--primary)] px-1.5 py-0.5">Default</span> : null}
                </div>
                <p>{a.recipient_name} · {a.phone}</p>
                <p className="text-xs text-[var(--fg-muted)]">
                  {a.address_line_1}{a.address_line_2 ? `, ${a.address_line_2}` : ''}, {a.city}{a.state ? `, ${a.state}` : ''}{a.postal_code ? ` - ${a.postal_code}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-3 pt-2 border-t border-[var(--border)] text-xs">
                <button type="button" onClick={() => openEdit(a)} className="text-[var(--primary)] hover:underline cursor-pointer">Edit</button>
                <button type="button" onClick={() => remove(a.id)} className="text-[var(--fg-muted)] hover:text-red-600 hover:underline cursor-pointer">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
