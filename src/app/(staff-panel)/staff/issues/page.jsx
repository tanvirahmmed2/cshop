'use client';

import { useCallback, useEffect, useState } from 'react';

export default function StaffIssuesPage() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setError('');
    const r = await fetch('/api/staff/issues');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setRows(j.data || []); else setError(j.error || 'Access denied.');
  }, []);
  useEffect(() => { load(); }, [load]);
  async function respond(id) {
    const response = (drafts[id] || '').trim();
    if (!response) return;
    const r = await fetch('/api/staff/issues', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, response, status: 'resolved' }) });
    if (r.ok) { setDrafts((p) => ({ ...p, [id]: '' })); load(); }
  }
  return (
    <div className="space-y-5 w-full">
      <h1 className="panel-title">Branch Issues</h1>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="space-y-3">{rows.map((i) => (
        <div key={i.id} className="magic-card p-4 space-y-2">
          <div className="flex justify-between"><h3 className="font-medium">{i.title}</h3><span className="capitalize">{i.status}</span></div>
          <p className="text-sm text-[var(--fg-muted)]">{i.description}</p>
          {i.response ? <p className="text-sm rounded border border-[var(--border)] p-2 text-emerald-700 dark:text-emerald-300"><strong>Response ({i.responded_by_type}):</strong> {i.response}</p> : null}
          <div className="flex gap-2"><input value={drafts[i.id] || ''} onChange={(e) => setDrafts((p) => ({ ...p, [i.id]: e.target.value }))} placeholder="Write response..." className="input-style min-w-0 flex-1" /><button type="button" onClick={() => respond(i.id)} className="magic-btn-primary cursor-pointer">Respond</button></div>
        </div>
      ))}</div>
    </div>
  );
}
