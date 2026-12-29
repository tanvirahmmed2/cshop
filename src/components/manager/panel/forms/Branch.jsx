'use client';
import { useState } from 'react';
export default function ManagerBranchForm({ initialData = {}, endpoint = '/api/manager/profile' }) {
    const [form, setForm] = useState({
        name: initialData.name || '',
        phone: initialData.phone || '',
        address_line_1: initialData.address_line_1 || '',
        city: initialData.city || '',
    });
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState('');
    async function onSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setFeedback('');
        try {
            const res = await fetch(endpoint, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            setFeedback(res.ok ? 'Saved.' : 'Could not update.');
        }
        finally {
            setSaving(false);
        }
    }
    return (<form onSubmit={onSubmit} className="space-y-4">
      {feedback ? <p className="text-sm text-[var(--fg-muted)]">{feedback}</p> : null}
      <input required placeholder="Branch Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style"/>
      <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style"/>
      <input placeholder="Address" value={form.address_line_1} onChange={(e) => setForm({ ...form, address_line_1: e.target.value })} className="input-style"/>
      <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-style"/>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Update Branch'}
      </button>
    </form>);
}
