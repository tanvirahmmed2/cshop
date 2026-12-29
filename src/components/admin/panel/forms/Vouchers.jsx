'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function VouchersForm() {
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
            if (payload.discount_value !== undefined && payload.discount_value !== '')
                payload.discount_value = Number(payload.discount_value);
            if (payload.min_order_amount !== undefined && payload.min_order_amount !== '')
                payload.min_order_amount = Number(payload.min_order_amount);
            const res = await fetch('/api/admin/vouchers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                setError(json.error || 'Could not save record.');
                return;
            }
            router.push('/admin/vouchers');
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
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div> : null}
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Code</label><input type="text" required value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Title</label><input type="text" required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Type (percentage/fixed/free_shipping)</label><input type="text" required value={form.discount_type || ''} onChange={(e) => setForm({ ...form, discount_type: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Value</label><input type="number" required step="any" value={form.discount_value || ''} onChange={(e) => setForm({ ...form, discount_value: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Min Order Amount</label><input type="number" step="any" value={form.min_order_amount || ''} onChange={(e) => setForm({ ...form, min_order_amount: e.target.value })} className="input-style"/></div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>);
}
