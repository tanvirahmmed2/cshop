'use client';

import { useState } from 'react';

const SubscriberForm = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setStatus('Subscribing...');
    try {
      const res = await fetch('/api/home/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: 'Newsletter Subscriber',
          email: email.trim(),
          subject: 'Newsletter Subscription',
          message: `Subscribed via footer form: ${email.trim()}`,
          contact_type: 'general',
        }),
      });
      if (res.ok) {
        setStatus('Subscribed! Thank you.');
        setEmail('');
      } else {
        setStatus('Could not subscribe right now.');
      }
    } catch {
      setStatus('Network error. Try again.');
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full flex flex-col items-start gap-3">
      <p className="text-sm font-medium">Get the latest updates about offers and new products</p>
      <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Enter your email address"
          className="input-style min-w-0 flex-1 h-11"
        />
        <button type="submit" className="px-6 rounded-md bg-secondary hover:bg-secondary-dark h-11 cursor-pointer text-white font-medium text-sm shrink-0">
          Subscribe
        </button>
      </div>
      {status ? <p className="text-xs text-[var(--fg-muted)]">{status}</p> : null}
    </form>
  );
};

export default SubscriberForm;
