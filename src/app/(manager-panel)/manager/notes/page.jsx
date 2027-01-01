'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerNotesPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ title: '', content: '' });
  const load = useCallback(async () => {
    const r = await fetch('/api/manager/notes');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setRows(j.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function onSubmit(e) {
    e.preventDefault();
    const r = await fetch('/api/manager/notes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { setForm({ title: '', content: '' }); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <div><h1 className="panel-title">My Private Notes</h1><p className="text-sm text-[var(--fg-muted)]">Visible only to your manager account.</p></div>
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0" />
        <textarea required rows={3} placeholder="Write note..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Note</button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">{rows.map((n) => (<div key={n.id} className="magic-card p-4 space-y-2"><div className="flex justify-between"><h3 className="font-medium">{n.title}</h3><button type="button" onClick={async () => { await fetch(`/api/manager/notes?id=${n.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 dark:text-rose-400 cursor-pointer">Delete</button></div><p className="text-sm text-[var(--fg-muted)] whitespace-pre-line">{n.content}</p></div>))}</div>
    </div>
  );
}
