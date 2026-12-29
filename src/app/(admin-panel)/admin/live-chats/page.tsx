'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminLiveChatsPage() {
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/live-chats');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setChats(json.data || []);
    } finally { setLoading(false); }
  }, []);

  const loadThread = useCallback(async (id) => {
    setActiveId(id);
    const res = await fetch(`/api/admin/live-chats?chat_id=${id}`);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.ok) {
      setActiveChat(json.data?.chat || null);
      setMessages(json.data?.messages || []);
    }
  }, []);

  useEffect(() => { loadList(); }, [loadList]);

  async function sendReply(e) {
    e.preventDefault();
    if (!activeId || !reply.trim()) return;
    const res = await fetch('/api/admin/live-chats', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: activeId, message: reply.trim() }),
    });
    if (res.ok) { setReply(''); loadThread(activeId); loadList(); }
  }

  return (
    <div className="space-y-5 w-full">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Live Chats (24h Anonymous Sessions)</h1>
        <p className="text-sm text-[var(--fg-muted)]">Guests chat without login for 24 hours; IP and device info are logged.</p>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[60vh]">
        <div className="magic-card p-3 space-y-2 overflow-y-auto max-h-[70vh]">
          {loading ? <div className="p-6 text-center"><span className="loader loader-sm" /></div> : chats.length === 0 ? (
            <p className="p-4 text-sm text-[var(--fg-muted)]">No live chats yet.</p>
          ) : chats.map((c) => (
            <button key={c.id} type="button" onClick={() => loadThread(c.id)} className={`w-full text-left rounded-md p-3 border cursor-pointer ${activeId === c.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)] hover:bg-[var(--surface-hover)]'}`}>
              <div className="flex justify-between text-xs"><span className="font-semibold">{c.guest_name || 'Guest'}</span><span className="magic-pill">{c.status}</span></div>
              <p className="text-[11px] font-mono text-[var(--fg-subtle)] mt-0.5">IP: {c.ip_address || 'unknown'}</p>
              <p className="text-xs text-[var(--fg-muted)] truncate mt-1">{c.last_message || '—'}</p>
            </button>
          ))}
        </div>
        <div className="magic-card p-4 lg:col-span-2 flex flex-col justify-between gap-4">
          {!activeChat ? <p className="text-sm text-[var(--fg-muted)] m-auto">Select a chat thread to inspect IP/device info and reply.</p> : (
            <>
              <div className="border-b border-[var(--border)] pb-3 text-xs text-[var(--fg-muted)] flex flex-wrap gap-3 justify-between">
                <div><strong className="text-[var(--fg)]">{activeChat.guest_name || 'Anonymous Guest'}</strong> · IP: <span className="font-mono">{activeChat.ip_address || '—'}</span></div>
                <div>Expires: {activeChat.expires_at ? new Date(activeChat.expires_at).toLocaleString() : '—'}</div>
                <div className="w-full truncate">Device: {activeChat.user_agent || '—'}</div>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 max-h-96 pr-1">
                {messages.map((m) => (
                  <div key={m.id} className={`rounded-lg px-3 py-2 text-sm max-w-[80%] ${m.sender_type === 'guest' ? 'bg-[var(--surface-muted)] text-[var(--fg)]' : 'bg-[var(--primary)] text-white ml-auto'}`}>
                    <p className="text-[10px] opacity-75 uppercase mb-0.5">{m.sender_type}</p>
                    <p>{m.message}</p>
                  </div>
                ))}
              </div>
              <form onSubmit={sendReply} className="flex gap-2">
                <input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Type reply..." className="input-style min-w-0 flex-1" />
                <button type="submit" className="magic-btn-primary cursor-pointer">Send</button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
