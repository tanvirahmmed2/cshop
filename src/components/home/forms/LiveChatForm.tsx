'use client';

import { useContext, useState } from 'react';
import { BiMinus, BiSend } from 'react-icons/bi';
import { SITE_NAME } from '@/lib/database/secret';
import { Context } from '../Context';

const LiveChatForm = () => {
  const { liveChat, setLiveChat } = useContext(Context);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([
    { from: 'bot', text: `Welcome to ${SITE_NAME}! How can we help you today?` },
  ]);
  const [sending, setSending] = useState(false);

  async function onSend(e) {
    e.preventDefault();
    const text = message.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { from: 'user', text }]);
    setMessage('');
    setSending(true);
    try {
      const res = await fetch('/api/home/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: name || 'Live Chat Visitor',
          subject: 'Live Chat Inquiry',
          message: text,
          contact_type: 'general',
        }),
      });
      if (res.ok) {
        setMessages((prev) => [...prev, { from: 'bot', text: 'Thanks! Our support team has received your message.' }]);
      } else {
        setMessages((prev) => [...prev, { from: 'bot', text: 'Message noted. Please check your connection or use Contact page.' }]);
      }
    } catch {
      setMessages((prev) => [...prev, { from: 'bot', text: 'Unable to send right now. Try again shortly.' }]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-96 h-[28rem] max-h-[calc(100vh-6rem)] rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl ${
        liveChat ? 'flex' : 'hidden'
      } flex-col overflow-hidden`}
    >
      <div className="flex items-center justify-between bg-primary text-white px-4 py-3">
        <div>
          <p className="font-semibold text-sm">Talk with {SITE_NAME}</p>
          <p className="text-[11px] text-white/80">Usually replies within minutes</p>
        </div>
        <button type="button" onClick={() => setLiveChat(false)} className="text-xl cursor-pointer hover:opacity-80" aria-label="Minimize chat">
          <BiMinus />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 text-sm bg-[var(--bg-subtle)]">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.from === 'user' ? 'justify-end' : 'justify-start'}`}>
            <span
              className={`max-w-[80%] rounded-lg px-3 py-2 ${
                m.from === 'user' ? 'bg-primary text-white' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--fg)]'
              }`}
            >
              {m.text}
            </span>
          </div>
        ))}
      </div>

      <form onSubmit={onSend} className="border-t border-[var(--border)] p-2.5 space-y-2 bg-[var(--surface)]">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name (optional)"
          className="w-full min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-2.5 py-1.5 text-xs outline-none focus:border-primary"
        />
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 min-w-0 rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={sending}
            className="rounded-md bg-secondary hover:bg-secondary-dark text-white p-2 cursor-pointer disabled:opacity-50"
            aria-label="Send message"
          >
            <BiSend className="text-lg" />
          </button>
        </div>
      </form>
    </div>
  );
};

export default LiveChatForm;
