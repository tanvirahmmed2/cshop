'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminHelpsPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ category: 'general', title: '', summary: '', content: '', is_published: true });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/helps');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/helps', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) { setForm({ category: 'general', title: '', summary: '', content: '', is_published: true }); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Help Articles</h1>
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style min-w-0" />
          <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0 md:col-span-2" />
        </div>
        <input placeholder="Summary" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} className="input-style min-w-0" />
        <textarea required rows={3} placeholder="Content *" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Create Help Article</button>
      </form>
      <div className="space-y-2">
        {loading ? <span className="loader loader-sm" /> : rows.map((h) => (
          <div key={h.id} className="magic-card p-4 flex justify-between gap-4">
            <div><span className="magic-pill mb-1">{h.category}</span><h3 className="font-semibold">{h.title}</h3><p className="text-sm text-[var(--fg-muted)]">{h.summary || h.content}</p></div>
            <button type="button" onClick={async () => { await fetch(`/api/admin/helps?id=${h.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer shrink-0">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
