'use client';

import { useCallback, useEffect, useState } from 'react';

export default function UserTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [form, setForm] = useState({ category: 'order', subject: '', priority: 'normal', message: '' });
  const [reply, setReply] = useState('');
  const [notice, setNotice] = useState('');

  const loadList = useCallback(async () => {
    const r = await fetch('/api/user/tickets');
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setTickets(j.data || []);
  }, []);
  const loadThread = useCallback(async (id) => {
    setActiveId(id);
    const r = await fetch(`/api/user/tickets?ticket_id=${id}`);
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) setMessages(j.data?.messages || []);
  }, []);
  useEffect(() => { loadList(); }, [loadList]);

  async function createTicket(e) {
    e.preventDefault();
    setNotice('');
    const r = await fetch('/api/user/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.ok) { setNotice('Ticket created.'); setForm({ category: 'order', subject: '', priority: 'normal', message: '' }); loadList(); }
  }

  async function sendReply(e) {
    e.preventDefault();
    if (!activeId || !reply.trim()) return;
    const r = await fetch('/api/user/tickets', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket_id: activeId, message: reply.trim() }) });
    if (r.ok) { setReply(''); loadThread(activeId); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold">Support Tickets</h1>
      {notice ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</div> : null}
      <form onSubmit={createTicket} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="input-style min-w-0"><option value="order">Order</option><option value="payment">Payment</option><option value="delivery">Delivery</option><option value="product">Product</option><option value="general">General</option></select>
          <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="input-style min-w-0 md:col-span-2" />
        </div>
        <textarea required rows={3} placeholder="Describe your issue..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Open Ticket</button>
      </form>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="magic-card p-3 space-y-2">{tickets.map((t) => (<button key={t.id} type="button" onClick={() => loadThread(t.id)} className={`w-full text-left p-3 rounded border cursor-pointer ${activeId === t.id ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)]'}`}><p className="font-mono text-[11px]">{t.ticket_number}</p><p className="font-semibold text-sm">{t.subject}</p><span className="magic-pill capitalize mt-1">{t.status}</span></button>))}</div>
        <div className="magic-card p-4 lg:col-span-2 flex flex-col gap-3">
          <div className="flex-1 space-y-2 max-h-80 overflow-y-auto">{messages.map((m) => (<div key={m.id} className={`rounded px-3 py-2 text-sm max-w-[80%] ${m.sender_type === 'user' ? 'bg-[var(--primary)] text-white ml-auto' : 'bg-[var(--surface-muted)]'}`}>{m.message}</div>))}</div>
          {activeId ? <form onSubmit={sendReply} className="flex gap-2"><input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write reply..." className="input-style min-w-0 flex-1" /><button type="submit" className="magic-btn-primary cursor-pointer">Send</button></form> : <p className="text-sm text-[var(--fg-muted)]">Select a ticket to view messages.</p>}
        </div>
      </div>
    </div>
  );
}
