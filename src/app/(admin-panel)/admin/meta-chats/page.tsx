'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminMetaChatsPage() {
  const [chats, setChats] = useState([]);
  const [platform, setPlatform] = useState('');
  const [configured, setConfigured] = useState({});
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [notice, setNotice] = useState('');

  const loadList = useCallback(async () => {
    const res = await fetch(`/api/admin/meta-chats${platform ? `?platform=${platform}` : ''}`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) { setChats(json.data || []); setConfigured(json.meta?.configured || {}); }
  }, [platform]);

  const loadThread = useCallback(async (id) => {
    setActiveId(id);
    const res = await fetch(`/api/admin/meta-chats?chat_id=${id}`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) setMessages(json.data?.messages || []);
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  async function sendReply(e) {
    e.preventDefault();
    if (!activeId || !body.trim()) return;
    setNotice('');
    const res = await fetch('/api/admin/meta-chats', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ meta_chat_id: activeId, body: body.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      setBody('');
      setNotice(json.meta?.dispatched_live ? 'Sent via Meta Graph API.' : 'Saved locally (set META_* tokens in .env to dispatch live).');
      loadThread(activeId); loadList();
    }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Meta Chats</h1>
          <p className="text-sm text-[var(--fg-muted)]">Webhook endpoint: <code>/api/webhooks/meta</code></p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['facebook', 'instagram', 'whatsapp'].map((p) => (
            <span key={p} className={`magic-pill capitalize ${configured[p] ? 'magic-pill-secondary' : ''}`}>{p}: {configured[p] ? 'Connected' : 'Token missing'}</span>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        {['', 'facebook', 'instagram', 'whatsapp'].map((p) => (
          <button key={p || 'all'} type="button" onClick={() => setPlatform(p)} className={`cursor-pointer capitalize ${platform === p ? 'magic-btn-primary' : 'magic-btn-secondary'}`}>{p || 'All'}</button>
        ))}
      </div>

      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[55vh]">
        <div className="magic-card p-3 space-y-2 overflow-y-auto max-h-[65vh]">
          {chats.length === 0 ? <p className="p-4 text-sm text-[var(--fg-muted)]">No Meta conversations yet.</p> : chats.map((c) => (
            <button key={c.id} type="button" onClick={() => loadThread(c.id)} className={`w-full text-left rounded-md p-3 border cursor-pointer ${activeId === c.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)]'}`}>
              <div className="flex justify-between text-xs"><span className="font-semibold">{c.external_name || c.external_thread_id}</span><span className="magic-pill capitalize">{c.platform}</span></div>
              <p className="text-xs text-[var(--fg-muted)] truncate mt-1">{c.last_message_preview || '—'}</p>
            </button>
          ))}
        </div>
        <div className="magic-card p-4 lg:col-span-2 flex flex-col justify-between gap-4">
          {!activeId ? <p className="text-sm text-[var(--fg-muted)] m-auto">Select a conversation to reply.</p> : (
            <>
              <div className="flex-1 overflow-y-auto space-y-2 max-h-96">
                {messages.map((m) => (
                  <div key={m.id} className={`rounded-lg px-3 py-2 text-sm max-w-[80%] ${m.direction === 'inbound' ? 'bg-[var(--surface-muted)]' : 'bg-[var(--primary)] text-white ml-auto'}`}>
                    <p className="text-[10px] opacity-75 uppercase">{m.sender_type}</p>
                    <p>{m.body}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={sendReply} className="flex gap-2">
                <input value={body} onChange={(e) => setBody(e.target.value)} placeholder="Reply..." className="input-style min-w-0 flex-1" />
                <button type="submit" className="magic-btn-primary cursor-pointer">Send</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
