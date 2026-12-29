'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerIssuesPage() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const load = useCallback(async () => {
    const r = await fetch('/api/manager/issues');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setRows(j.data || []);
  }, []);
  useEffect(() => { load(); }, [load]);
  async function respond(id) {
    const response = (drafts[id] || '').trim();
    if (!response) return;
    const r = await fetch('/api/manager/issues', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, response, status: 'resolved' }) });
    if (r.ok) { setDrafts((p) => ({ ...p, [id]: '' })); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Branch Issues</h1>
      <div className="space-y-3">{rows.map((i) => (
        <div key={i.id} className="magic-card p-4 space-y-2">
          <div className="flex justify-between"><h3 className="font-semibold">{i.title}</h3><span className="magic-pill capitalize">{i.status}</span></div>
          <p className="text-sm text-[var(--fg-muted)]">{i.description}</p>
          {i.response ? <p className="text-sm rounded bg-emerald-50 border border-emerald-200 p-2 text-emerald-900"><strong>Response ({i.responded_by_type}):</strong> {i.response}</p> : null}
          <div className="flex gap-2"><input value={drafts[i.id] || ''} onChange={(e) => setDrafts((p) => ({ ...p, [i.id]: e.target.value }))} placeholder="Write response..." className="input-style min-w-0 flex-1" /><button type="button" onClick={() => respond(i.id)} className="magic-btn-primary cursor-pointer">Respond</button></div>
        </div>
      ))}</div>
    </div>
  );
}
