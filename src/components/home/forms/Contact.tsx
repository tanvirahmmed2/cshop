'use client';

import { useState } from 'react';

export default function ContactForm({ contactType = 'general' }) {
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', subject: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/home/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, contact_type: contactType }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setFeedback({ type: 'success', text: `Submitted! Reference: ${json.data?.request_code || 'OK'}` });
        setForm({ full_name: '', email: '', phone: '', subject: '', message: '' });
      } else {
        setFeedback({ type: 'error', text: json.error || 'Could not submit your message.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {feedback ? (
        <div className={`rounded-md border px-3 py-2 text-sm ${feedback.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200' : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200'}`}>
          {feedback.text}
        </div>
      ) : null}
      <input required placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-style min-w-0" />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <input type="email" placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style min-w-0" />
        <input placeholder="Phone (optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style min-w-0" />
      </div>
      <input required placeholder="Subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-style min-w-0" />
      <textarea required rows={5} placeholder="Message details..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input-style min-w-0" />
      <button type="submit" disabled={loading} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {loading ? 'Sending...' : 'Submit'}
      </button>
    </form>
  );
}
