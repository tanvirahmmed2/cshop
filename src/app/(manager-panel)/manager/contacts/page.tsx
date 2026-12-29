'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerContactsPage() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const load = useCallback(async () => {
    const r = await fetch('/api/manager/contacts');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setRows(j.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function reply(id) {
    const reply_text = (drafts[id] || '').trim();
    if (!reply_text) return;
    const r = await fetch('/api/manager/contacts', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, reply_text, status: 'replied' }) });
    if (r.ok) { setDrafts((p) => ({ ...p, [id]: '' })); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Contacts</h1>
      <div className="space-y-3">{rows.map((c) => (
        <div key={c.id} className="magic-card p-4 space-y-2">
          <div className="flex justify-between"><h3 className="font-semibold">{c.subject}</h3><span className="magic-pill capitalize">{c.status}</span></div>
          <p className="text-xs text-[var(--fg-muted)]">{c.full_name} · {c.phone || '—'}</p>
          <p className="text-sm">{c.message}</p>
          {c.reply_text ? <p className="text-sm rounded bg-emerald-50 border border-emerald-200 p-2 text-emerald-900"><strong>Replied ({c.replied_by_type}):</strong> {c.reply_text}</p> : null}
          <div className="flex gap-2"><input value={drafts[c.id] || ''} onChange={(e) => setDrafts((p) => ({ ...p, [c.id]: e.target.value }))} placeholder="Reply..." className="input-style min-w-0 flex-1" /><button type="button" onClick={() => reply(c.id)} className="magic-btn-primary cursor-pointer">Reply</button></div>
        </div>
      ))}</div>
    </div>
  );
}
