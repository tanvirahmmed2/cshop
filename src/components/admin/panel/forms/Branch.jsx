'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function BranchForm({ initialData = {}, endpoint = '/api/admin/branches', method = 'POST', redirectTo = '/admin/branches', }) {
    const router = useRouter();
    const [form, setForm] = useState({
        name: initialData.name || '',
        code: initialData.code || '',
        email: initialData.email || '',
        phone: initialData.phone || '',
        address_line_1: initialData.address_line_1 || '',
        city: initialData.city || '',
        state: initialData.state || '',
        postal_code: initialData.postal_code || '',
        country: initialData.country || 'Bangladesh',
        is_main: Boolean(initialData.is_main),
        is_pos_enabled: initialData.is_pos_enabled !== undefined ? Boolean(initialData.is_pos_enabled) : true,
        is_active: initialData.is_active !== undefined ? Boolean(initialData.is_active) : true,
    });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    async function onSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const res = await fetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                setError(json.error || 'Failed to save branch.');
                return;
            }
            router.push(redirectTo);
            router.refresh();
        }
        catch {
            setError('Network error.');
        }
        finally {
            setSaving(false);
        }
    }
    return (<form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <input required placeholder="Branch Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="Branch Code (auto if empty)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-style min-w-0"/>
        <input type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="Address Line 1" value={form.address_line_1} onChange={(e) => setForm({ ...form, address_line_1: e.target.value })} className="input-style sm:col-span-2"/>
        <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="State / Division" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="Postal Code" value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} className="input-style min-w-0"/>
        <input placeholder="Country" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} className="input-style min-w-0"/>
      </div>
      <div className="flex flex-wrap gap-5 text-sm text-[var(--fg-muted)]">
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_main} onChange={(e) => setForm({ ...form, is_main: e.target.checked })}/> Main Branch</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_pos_enabled} onChange={(e) => setForm({ ...form, is_pos_enabled: e.target.checked })}/> POS Enabled</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/> Active</label>
      </div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save Branch'}
      </button>
    </form>);
}
