'use client';

import { useState } from 'react';
import { BiHide, BiShow } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';

export default function UserRecoveryForm({ initialToken = '' }) {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      const res = await fetch('/api/user-auth/recovery', {
        method: mode === 'request' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(mode === 'request' ? { email } : { token, newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Request failed.');
        return;
      }
      const msg = json.data?.message || 'Done.';
      setMessage(msg);
      toast.success(msg);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="panel-alert-error">{error}</div> : null}
      {message ? <div className="panel-alert-success">{message}</div> : null}

      {mode === 'request' ? (
        <div>
          <label htmlFor="recovery-email" className="panel-label">
            Email
          </label>
          <input
            id="recovery-email"
            type="email"
            required
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-style min-w-0"
          />
        </div>
      ) : (
        <>
          <div>
            <label htmlFor="recovery-token" className="panel-label">
              Reset token
            </label>
            <input
              id="recovery-token"
              type="text"
              required
              placeholder="Paste reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="input-style min-w-0 font-mono"
            />
          </div>

          <div>
            <label htmlFor="recovery-password" className="panel-label">
              New password
            </label>
            <div className="relative">
              <input
                id="recovery-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-style min-w-0 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <BiHide className="text-lg" /> : <BiShow className="text-lg" />}
              </button>
            </div>
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={loading}
        className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60"
      >
        {loading ? 'Submitting...' : mode === 'request' ? 'Send reset link' : 'Update password'}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'request' ? 'reset' : 'request');
            setError('');
            setMessage('');
          }}
          className="text-xs text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer"
        >
          {mode === 'request' ? 'Have a reset token?' : 'Request a new link'}
        </button>
      </div>
    </form>
  );
}
