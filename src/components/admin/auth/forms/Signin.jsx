'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminSigninForm() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin-auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Sign in failed.');
        return;
      }
      router.push('/admin');
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</div> : null}
      <div className="space-y-1">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Email, phone, or username</label>
        <input type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="admin@monihari.com" className="input-style min-w-0" />
      </div>
      <div className="space-y-1">
        <label className="text-xs font-medium text-[var(--fg-muted)]">Password</label>
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="input-style min-w-0" />
      </div>
      <button type="submit" disabled={loading} className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60">
        {loading ? 'Signing in...' : 'Sign In'}
      </button>
    </form>
  );
}
