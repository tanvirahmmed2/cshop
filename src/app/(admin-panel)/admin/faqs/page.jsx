'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminFaqsPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ category: 'general', question: '', answer: '', sort_order: 0, is_published: true });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/faqs');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load FAQs.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/faqs', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) { setForm({ category: 'general', question: '', answer: '', sort_order: 0, is_published: true }); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">FAQs</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-800">{error}</div> : null}
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style min-w-0" />
          <input required placeholder="Question *" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} className="input-style min-w-0 md:col-span-2" />
        </div>
        <textarea required rows={3} placeholder="Answer *" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Create FAQ</button>
      </form>
      <div className="space-y-2">
        {loading ? <span className="loader loader-sm" /> : rows.map((f) => (
          <div key={f.id} className="magic-card p-4 flex justify-between gap-4">
            <div><span className="magic-pill mb-1">{f.category}</span><h3 className="font-semibold">{f.question}</h3><p className="text-sm text-[var(--fg-muted)]">{f.answer}</p></div>
            <button type="button" onClick={async () => { await fetch(`/api/admin/faqs?id=${f.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer shrink-0">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
