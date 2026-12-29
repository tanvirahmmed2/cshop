'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminContactsPage() {
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [replyDrafts, setReplyDrafts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (status) p.set('status', status);
      if (search.trim()) p.set('search', search.trim());
      const res = await fetch(`/api/admin/contacts?${p.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
      else setError(json.error || 'Could not load contacts.');
    } catch { setError('Network error.'); } finally { setLoading(false); }
  }, [status, search]);

  useEffect(() => { load(); }, [load]);

  async function sendReply(id) {
    const reply_text = (replyDrafts[id] || '').trim();
    if (!reply_text) return;
    setError(''); setNotice('');
    const res = await fetch('/api/admin/contacts', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, reply_text, status: 'replied' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) { setError(json.error || 'Reply failed.'); return; }
    setNotice(`Reply saved for ${json.data.request_code}.`);
    setReplyDrafts((prev) => ({ ...prev, [id]: '' }));
    load();
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Contacts & Requests</h1>
          <p className="text-sm text-[var(--fg-muted)]">View customer messages and reply directly (assignment fields removed).</p>
        </div>
        <div className="flex gap-2">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-style min-w-0">
            <option value="">All Status</option>
            <option value="new">New</option>
            <option value="in_progress">In Progress</option>
            <option value="replied">Replied</option>
            <option value="resolved">Resolved</option>
          </select>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="input-style min-w-0" />
        </div>
      </div>

      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{notice}</div> : null}

      <div className="space-y-3">
        {loading ? <div className="magic-card p-10 text-center"><span className="loader loader-sm" /></div> : rows.length === 0 ? (
          <div className="magic-card p-10 text-center text-[var(--fg-muted)]">No contact messages found.</div>
        ) : rows.map((c) => (
          <div key={c.id} className="magic-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-xs text-[var(--fg-subtle)]">{c.request_code}</span>
                <h3 className="font-semibold text-[var(--fg)]">{c.subject}</h3>
                <p className="text-xs text-[var(--fg-muted)]">{c.full_name} · {c.phone || '—'} · {c.email || '—'}</p>
              </div>
              <div className="flex gap-2">
                <span className="magic-pill capitalize">{c.contact_type}</span>
                <span className={`magic-pill capitalize ${c.status === 'replied' || c.status === 'resolved' ? 'magic-pill-secondary' : 'magic-pill-primary'}`}>{c.status}</span>
              </div>
            </div>
            <p className="text-sm text-[var(--fg)] whitespace-pre-line">{c.message}</p>
            {c.reply_text ? (
              <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                <p className="text-[11px] uppercase font-semibold mb-1">Replied ({c.replied_by_type})</p>
                <p>{c.reply_text}</p>
              </div>
            ) : null}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                placeholder="Write reply..."
                value={replyDrafts[c.id] || ''}
                onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                className="input-style min-w-0 flex-1"
              />
              <button type="button" onClick={() => sendReply(c.id)} className="magic-btn-primary cursor-pointer shrink-0">Send Reply</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
