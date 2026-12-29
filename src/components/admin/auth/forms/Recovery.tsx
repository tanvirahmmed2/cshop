'use client';

import { useState } from 'react';

export default function AdminRecoveryForm({ initialToken = '' }) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [mode, setMode] = useState(initialToken ? 'reset' : 'request');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/admin-auth/recovery', {
        method: mode === 'request' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'request' ? { email } : { token, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Request failed.');
        return;
      }
      setMessage(json.data?.message || 'Done.');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      {message ? <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">{message}</div> : null}
      {mode === 'request' ? (
        <input type="email" required placeholder="Admin email address" value={email} onChange={(e) => setEmail(e.target.value)} className="input-style min-w-0" />
      ) : (
        <>
          <input type="text" required placeholder="Reset token" value={token} onChange={(e) => setToken(e.target.value)} className="input-style min-w-0" />
          <input type="password" required minLength={8} placeholder="New password (min 8 chars)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="input-style min-w-0" />
        </>
      )}
      <button type="submit" disabled={loading} className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60">
        {loading ? 'Submitting...' : mode === 'request' ? 'Send Reset Link' : 'Update Password'}
      </button>
      <button type="button" onClick={() => setMode(mode === 'request' ? 'reset' : 'request')} className="text-xs text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer">
        {mode === 'request' ? 'Already have a reset token?' : 'Request a new link'}
      </button>
    </form>
  );
}
