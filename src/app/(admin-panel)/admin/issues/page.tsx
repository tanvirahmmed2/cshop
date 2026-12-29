'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminIssuesPage() {
  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/issues');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load issues.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function respond(id) {
    const response = (drafts[id] || '').trim();
    if (!response) return;
    setError(''); setNotice('');
    const res = await fetch('/api/admin/issues', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, response, status: 'resolved' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Could not save response.'); return; }
    setNotice('Response saved with your account.');
    setDrafts((p) => ({ ...p, [id]: '' }));
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Issues</h1>
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">{notice}</div> : null}
      <div className="space-y-3">
        {loading ? <div className="magic-card p-10 text-center"><span className="loader loader-sm" /></div> : rows.length === 0 ? (
          <div className="magic-card p-10 text-center text-[var(--fg-muted)]">No issues reported yet.</div>
        ) : rows.map((i) => (
          <div key={i.id} className="magic-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-[var(--fg-subtle)]">{i.issue_number} · {i.source_panel}</span>
                <h3 className="font-semibold">{i.title}</h3>
                <p className="text-xs text-[var(--fg-muted)]">Branch: {i.branch_name || 'Global'} · Priority: {i.priority}</p>
              </div>
              <span className={`magic-pill capitalize ${i.status === 'resolved' || i.status === 'closed' ? 'magic-pill-secondary' : 'magic-pill-primary'}`}>{i.status}</span>
            </div>
            <p className="text-sm text-[var(--fg)]">{i.description}</p>
            {i.response ? (
              <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <p className="text-[11px] uppercase font-semibold">Responded by {i.responded_by_type} ({i.responded_at ? new Date(i.responded_at).toLocaleString() : ''})</p>
                <p>{i.response}</p>
              </div>
            ) : null}
            <div className="flex flex-col sm:flex-row gap-2">
              <input placeholder="Write response..." value={drafts[i.id] || ''} onChange={(e) => setDrafts((p) => ({ ...p, [i.id]: e.target.value }))} className="input-style min-w-0 flex-1" />
              <button type="button" onClick={() => respond(i.id)} className="magic-btn-primary cursor-pointer">Submit Response</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
