'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
export default function ExpensesForm() {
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
            if (payload.amount !== undefined && payload.amount !== '')
                payload.amount = Number(payload.amount);
            const res = await fetch('/api/manager/expenses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                setError(json.error || 'Could not save record.');
                return;
            }
            router.push('/manager/expenses');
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
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Title</label><input type="text" required value={form.title || ''} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style"/></div>
      <div className="space-y-1">
        <label className="panel-label">Category</label>
        <select value={form.category || 'management'} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style">
          <option value="general">General</option>
          <option value="management">Management</option>
          <option value="salary">Salary</option>
          <option value="utility">Utility</option>
          <option value="rent">Rent</option>
          <option value="marketing">Marketing</option>
          <option value="logistics">Logistics</option>
          <option value="maintenance">Maintenance</option>
          <option value="tax">Tax</option>
          <option value="other">Other</option>
        </select>
      </div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Amount</label><input type="number" required step="any" value={form.amount || ''} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input-style"/></div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>);
}
