'use client';

import { useEffect, useState } from 'react';
import { BiHide, BiShow } from 'react-icons/bi';

export default function ManagerRecoveryForm() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState('request');
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function requestOtp(targetEmail) {
    const res = await fetch('/api/manager-auth/recovery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: targetEmail }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.ok) {
      setError(json.error || 'Failed to send OTP code.');
      return false;
    }
    setMessage(json.data?.message || 'If an account exists for that email, a 6-digit OTP code has been sent.');
    setCooldown(Number(json.data?.cooldownSeconds) || 60);
    return true;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    try {
      if (mode === 'request') {
        const ok = await requestOtp(email.trim());
        if (ok) setMode('reset');
        return;
      }

      const res = await fetch('/api/manager-auth/recovery', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), newPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) {
        setError(json.error || 'Failed to update password.');
        return;
      }
      setMessage(json.data?.message || 'Password updated successfully.');
      setCode('');
      setNewPassword('');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function onResend() {
    if (cooldown > 0 || !email.trim()) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await requestOtp(email.trim());
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? (
        <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      ) : null}
      {message ? (
        <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      ) : null}

      <div>
        <label htmlFor="manager-recovery-email" className="panel-label">
          Manager email
        </label>
        <input
          id="manager-recovery-email"
          type="email"
          required
          placeholder="manager@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input-style min-w-0"
        />
      </div>

      {mode === 'reset' ? (
        <>
          <div>
            <label htmlFor="manager-recovery-otp" className="panel-label">
              6-digit OTP code
            </label>
            <input
              id="manager-recovery-otp"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoComplete="one-time-code"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="input-style min-w-0 font-mono text-center tracking-[0.4em]"
            />
          </div>

          <div>
            <label htmlFor="manager-recovery-password" className="panel-label">
              New password
            </label>
            <div className="relative">
              <input
                id="manager-recovery-password"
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
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60"
      >
        {loading ? 'Submitting...' : mode === 'request' ? 'Send OTP' : 'Update Password'}
      </button>

      <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'request' ? 'reset' : 'request');
            setError('');
            setMessage('');
          }}
          className="hover:text-[var(--primary)] cursor-pointer"
        >
          {mode === 'request' ? 'Already have an OTP code?' : 'Change email'}
        </button>

        {mode === 'reset' ? (
          <button
            type="button"
            disabled={cooldown > 0 || loading || !email.trim()}
            onClick={onResend}
            className="hover:text-[var(--primary)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
          </button>
        ) : null}
      </div>
    </form>
  );
}
