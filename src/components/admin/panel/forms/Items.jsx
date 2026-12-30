'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function ItemsForm() {
    const router = useRouter();
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    async function onSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const payload = { ...form };
            if (payload.cost_price !== undefined && payload.cost_price !== '')
                payload.cost_price = Number(payload.cost_price);
            if (payload.selling_price !== undefined && payload.selling_price !== '')
                payload.selling_price = Number(payload.selling_price);
            const res = await fetch('/api/admin/items', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                setError(json.error || 'Could not save record.');
                return;
            }
            router.push('/admin/items');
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
      {error ? <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Product Name</label><input type="text" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">SKU</label><input type="text" value={form.sku || ''} onChange={(e) => setForm({ ...form, sku: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Barcode *</label><input type="text" required value={form.barcode || ''} onChange={(e) => setForm({ ...form, barcode: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Cost Price</label><input type="number" step="any" value={form.cost_price || ''} onChange={(e) => setForm({ ...form, cost_price: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Selling Price</label><input type="number" required step="any" value={form.selling_price || ''} onChange={(e) => setForm({ ...form, selling_price: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Unit</label><input type="text" value={form.unit || ''} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Short Description</label><textarea rows={4} value={form.short_description || ''} onChange={(e) => setForm({ ...form, short_description: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Image URL</label><input type="text" value={form.image_url || ''} onChange={(e) => setForm({ ...form, image_url: e.target.value })} className="input-style"/></div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>);
}
