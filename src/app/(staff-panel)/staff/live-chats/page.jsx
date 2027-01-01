'use client';

import { useCallback, useEffect, useState } from 'react';

export default function StaffLiveChatsPage() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [error, setError] = useState('');

  const loadList = useCallback(async () => {
    setError('');
    const r = await fetch('/api/staff/live-chats');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setChats(j.data || []); else setError(j.error || 'Access denied.');
  }, []);
  const loadThread = useCallback(async (id) => {
    setActiveId(id);
    const r = await fetch(`/api/staff/live-chats?chat_id=${id}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setMessages(j.data?.messages || []);
  }, []);
  useEffect(() => { loadList(); }, [loadList]);

  async function send(e) {
    e.preventDefault();
    if (!activeId || !reply.trim()) return;
    const r = await fetch('/api/staff/live-chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: activeId, message: reply.trim() }) });
    if (r.ok) { setReply(''); loadThread(activeId); loadList(); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="panel-title">Live Chats</h1>
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="magic-card p-3 space-y-2">{chats.map((c) => (<button key={c.id} type="button" onClick={() => loadThread(c.id)} className={`w-full text-left p-3 rounded border cursor-pointer ${activeId === c.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)]'}`}><p className="font-medium text-xs">{c.guest_name || 'Guest'} · {c.ip_address || '—'}</p><p className="text-xs text-[var(--fg-muted)] truncate">{c.last_message || '—'}</p></button>))}</div>
        <div className="magic-card p-4 lg:col-span-2 flex flex-col gap-3">
          <div className="flex-1 space-y-2 max-h-96 overflow-y-auto">{messages.map((m) => (<div key={m.id} className={`rounded px-3 py-2 text-sm max-w-[80%] ${m.sender_type === 'guest' ? 'bg-[var(--surface-muted)]' : 'bg-[var(--primary)] text-white ml-auto'}`}>{m.message}</div>))}</div>
          {activeId ? <form onSubmit={send} className="flex gap-2"><input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply..." className="input-style min-w-0 flex-1" /><button type="submit" className="magic-btn-primary cursor-pointer">Send</button></form> : <p className="text-sm text-[var(--fg-muted)]">Select a chat thread.</p>}
        </div>
      </div>
    </div>
  );
}
