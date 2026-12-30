'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from '@/components/ui/Toaster';

const fmtTime = (v) => (v ? new Date(v).toLocaleString() : '—');
const fmtShort = (v) => (v ? new Date(v).toLocaleDateString() : '—');

export default function AdminWhatsappChatsPage() {
  const [chats, setChats] = useState([]);
  const [configured, setConfigured] = useState(false);
  const [summary, setSummary] = useState({ total: 0, open_count: 0, unread_total: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await fetch(`/api/admin/meta-chats/whatsapp?${qs.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setChats(Array.isArray(json.data) ? json.data : []);
        setConfigured(Boolean(json.meta?.configured));
        if (json.meta?.summary) setSummary(json.meta.summary);
      } else {
        toast.error(json.error || 'Could not load WhatsApp chats.');
      }
    } catch {
      toast.error('Network error while loading WhatsApp chats.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const loadThread = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/admin/meta-chats/whatsapp?chat_id=${encodeURIComponent(id)}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && json.data) {
        setActiveChat(json.data.chat);
        setMessages(Array.isArray(json.data.messages) ? json.data.messages : []);
      } else {
        toast.error(json.error || 'Could not load conversation.');
      }
    } catch {
      toast.error('Network error while loading conversation.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => { if (active) loadList(); }, 0);
    return () => { active = false; clearTimeout(t); };
  }, [loadList]);

  async function sendReply(e) {
    e.preventDefault();
    if (!activeChat?.id || !reply.trim()) return;
    setSending(true);
    try {
      const res = await fetch('/api/admin/meta-chats/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta_chat_id: activeChat.id, body: reply.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not send reply.');
        return;
      }
      setReply('');
      toast.success(json.meta?.dispatched_live ? 'Sent via WhatsApp Cloud API.' : 'Reply saved locally.');
      loadThread(activeChat.id);
      loadList();
    } catch {
      toast.error('Network error while sending reply.');
    } finally {
      setSending(false);
    }
  }

  async function updateChat(patch) {
    if (!activeChat?.id) return;
    try {
      const res = await fetch('/api/admin/meta-chats/whatsapp', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta_chat_id: activeChat.id, ...patch }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        toast.error(json.error || 'Could not update conversation.');
        return;
      }
      toast.success('Conversation updated.');
      setActiveChat((prev) => (prev ? { ...prev, ...json.data } : prev));
      loadList();
    } catch {
      toast.error('Network error while updating conversation.');
    }
  }

  return (
    <div className="panel-page">
      <div className="panel-header">
        <div>
          <h1 className="panel-title">WhatsApp Chats</h1>
          <p className="panel-subtitle">WhatsApp Business conversations · Webhook: /api/webhooks/meta</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="panel-badge">{configured ? 'Token connected' : 'Token missing'}</span>
          <button type="button" onClick={loadList} className="magic-btn-secondary text-xs cursor-pointer">Refresh</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="panel-stat">
          <p className="panel-stat-label">Total threads</p>
          <p className="panel-stat-value">{Number(summary.total || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Open</p>
          <p className="panel-stat-value">{Number(summary.open_count || 0)}</p>
        </div>
        <div className="panel-stat">
          <p className="panel-stat-label">Unread messages</p>
          <p className="panel-stat-value text-[var(--primary)]">{Number(summary.unread_total || 0)}</p>
        </div>
      </div>

      <div className="panel-card !p-3 flex flex-col sm:flex-row gap-2">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, message..." className="input-style sm:max-w-xs" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style sm:w-40">
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="pending">Pending</option>
          <option value="resolved">Resolved</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[58vh]">
        <div className="panel-card !p-2 space-y-1 overflow-y-auto max-h-[66vh]">
          {loading ? (
            <div className="panel-empty"><span className="loader loader-sm" /></div>
          ) : chats.length === 0 ? (
            <p className="panel-empty">No WhatsApp conversations yet.</p>
          ) : (
            chats.map((c) => {
              const selected = activeChat?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => loadThread(c.id)}
                  className={`w-full text-left rounded-md p-3 border transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--primary)] bg-[var(--primary-soft)]'
                      : 'border-transparent hover:bg-[var(--surface-hover)] hover:border-[var(--border)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{c.external_name || c.external_phone || c.external_thread_id}</span>
                    {Number(c.unread_count) > 0 ? (
                      <span className="panel-badge !text-[10px] text-[var(--primary)]">{c.unread_count}</span>
                    ) : (
                      <span className="text-[11px] text-[var(--fg-subtle)]">{fmtShort(c.last_message_at || c.created_at)}</span>
                    )}
                  </div>
                  {c.external_phone ? <p className="text-[11px] text-[var(--fg-subtle)]">{c.external_phone}</p> : null}
                  <p className="text-xs text-[var(--fg-muted)] truncate mt-0.5">{c.last_message_preview || 'No messages yet'}</p>
                  <div className="mt-1.5"><span className="panel-badge !text-[10px] capitalize">{c.status}</span></div>
                </button>
              );
            })
          )}
        </div>

        <div className="panel-card lg:col-span-2 flex flex-col justify-between gap-4 min-h-[58vh]">
          {!activeChat ? (
            <p className="panel-empty m-auto">Select a WhatsApp conversation to read and reply.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h2 className="text-sm font-medium">{activeChat.external_name || activeChat.external_phone || activeChat.external_thread_id}</h2>
                  <p className="text-xs text-[var(--fg-subtle)]">{activeChat.external_phone || activeChat.external_thread_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  {Number(activeChat.unread_count) > 0 ? (
                    <button type="button" onClick={() => updateChat({ mark_read: true })} className="magic-btn-secondary !py-1 !px-2.5 text-xs cursor-pointer">
                      Mark read
                    </button>
                  ) : null}
                  <select
                    value={activeChat.status || 'open'}
                    onChange={(e) => updateChat({ status: e.target.value })}
                    className="input-style !py-1 !text-xs w-32"
                  >
                    <option value="open">Open</option>
                    <option value="pending">Pending</option>
                    <option value="resolved">Resolved</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 max-h-[44vh] pr-1">
                {messages.length === 0 ? (
                  <p className="panel-empty">No messages in this thread yet.</p>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-md border px-3 py-2 text-sm max-w-[82%] ${
                        m.direction === 'inbound'
                          ? 'border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]'
                          : 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--fg)] ml-auto'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] text-[var(--fg-subtle)] mb-0.5">
                        <span className="capitalize">{m.sender_type}</span>
                        <span>{fmtTime(m.sent_at)}</span>
                      </div>
                      {m.body ? <p className="whitespace-pre-wrap">{m.body}</p> : null}
                      {m.media_url ? (
                        <a href={m.media_url} target="_blank" rel="noreferrer" className="text-xs text-[var(--primary)] underline mt-1 inline-block">
                          View attachment
                        </a>
                      ) : null}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={sendReply} className="flex gap-2 border-t border-[var(--border)] pt-3">
                <input
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Write a WhatsApp reply..."
                  className="input-style min-w-0 flex-1"
                />
                <button type="submit" disabled={sending || !reply.trim()} className="magic-btn-primary cursor-pointer disabled:opacity-60">
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
