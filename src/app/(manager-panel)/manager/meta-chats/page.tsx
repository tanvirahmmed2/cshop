'use client';

import { useCallback, useEffect, useState } from 'react';

export default function ManagerMetaChatsPage() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');

  const loadList = useCallback(async () => {
    const r = await fetch('/api/manager/meta-chats');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setChats(j.data || []);
  }, []);
  const loadThread = useCallback(async (id) => {
    setActiveId(id);
    const r = await fetch(`/api/manager/meta-chats?chat_id=${id}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setMessages(j.data?.messages || []);
  }, []);
  useEffect(() => { loadList(); }, [loadList]);

  async function send(e) {
    e.preventDefault();
    if (!activeId || !body.trim()) return;
    const r = await fetch('/api/manager/meta-chats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ meta_chat_id: activeId, body: body.trim() }) });
    if (r.ok) { setBody(''); loadThread(activeId); loadList(); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Meta Chats</h1>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="magic-card p-3 space-y-2">{chats.map((c) => (<button key={c.id} type="button" onClick={() => loadThread(c.id)} className={`w-full text-left p-3 rounded border cursor-pointer ${activeId === c.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)]'}`}><p className="font-semibold text-xs">{c.external_name || c.external_thread_id} · {c.platform}</p><p className="text-xs text-[var(--fg-muted)] truncate">{c.last_message_preview || '—'}</p></button>))}</div>
        <div className="magic-card p-4 lg:col-span-2 flex flex-col gap-3">
          <div className="flex-1 space-y-2 max-h-96 overflow-y-auto">{messages.map((m) => (<div key={m.id} className={`rounded px-3 py-2 text-sm max-w-[80%] ${m.direction === 'inbound' ? 'bg-[var(--surface-muted)]' : 'bg-[var(--primary)] text-white ml-auto'}`}>{m.body}</div>))}</div>
          {activeId ? <form onSubmit={send} className="flex gap-2"><input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Reply..." className="input-style min-w-0 flex-1" /><button type="submit" className="magic-btn-primary cursor-pointer">Send</button></form> : <p className="text-sm text-[var(--fg-muted)]">Select a conversation.</p>}
        </div>
      </div>
    </div>
  );
}
