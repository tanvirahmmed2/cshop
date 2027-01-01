'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function UserTicketForm({ userId }) {
  const router = useRouter();
  const [form, setForm] = useState({ subject: '', category: 'general', priority: 'normal', message: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.message.trim() || form.message.trim().length < 3) {
      setError('Please enter a message (at least 3 characters).');
      return;
    }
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
      {error ? <div className="panel-alert-error">{error}</div> : null}
      <input required placeholder="Ticket subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-style" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style">
          <option value="general">General</option>
          <option value="order">Order</option>
          <option value="payment">Payment</option>
          <option value="delivery">Delivery</option>
          <option value="return_refund">Return / Refund</option>
          <option value="account">Account</option>
          <option value="technical">Technical</option>
          <option value="other">Other</option>
        </select>
        <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="input-style">
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
      <textarea
        required
        rows={4}
        placeholder="Describe your issue..."
        value={form.message}
        onChange={(e) => setForm({ ...form, message: e.target.value })}
        className="input-style"
      />
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Submitting...' : 'Open Ticket'}
      </button>
    </form>
  );
}
