'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UserTicketForm({ userId }) {
  const router = useRouter();
  const [form, setForm] = useState({ subject: '', category: 'general', priority: 'normal' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/user/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Could not create ticket.');
        return;
      }
      router.push(`/user/${userId}/tickets`);
      router.refresh();
    } catch {
      setError('Network error.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</div> : null}
      <input required placeholder="Ticket subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-style" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style">
          <option value="general">General</option>
          <option value="order">Order</option>
          <option value="payment">Payment</option>
          <option value="delivery">Delivery</option>
          <option value="return_refund">Return / Refund</option>
        </select>
        <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input-style">
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Submitting...' : 'Open Ticket'}
      </button>
    </form>
  );
}
