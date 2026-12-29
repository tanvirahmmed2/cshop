'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminNotesPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ title: '', content: '', color: '#fef08a', is_pinned: false });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/notes');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) { setForm({ title: '', content: '', color: '#fef08a', is_pinned: false }); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">My Private Notes</h1>
        <p className="text-sm text-[var(--fg-muted)]">These notes are strictly private and visible only to your account.</p>
      </div>
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <input required placeholder="Note Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
        <textarea required rows={3} placeholder="Write your private note..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Note</button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {loading ? <span className="loader loader-sm" /> : rows.map((n) => (
          <div key={n.id} className="magic-card p-4 space-y-2">
            <div className="flex justify-between gap-2">
              <h3 className="font-semibold">{n.title}</h3>
              <button type="button" onClick={async () => { await fetch(`/api/admin/notes?id=${n.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer">Delete</button>
            </div>
            <p className="text-sm text-[var(--fg-muted)] whitespace-pre-line">{n.content}</p>
            <p className="text-[11px] text-[var(--fg-subtle)]">{new Date(n.updated_at).toLocaleString()}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
