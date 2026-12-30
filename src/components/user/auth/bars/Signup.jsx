'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BiHide, BiShow } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';

function SignupInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '';

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [accountExists, setAccountExists] = useState(false);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (error) setError('');
    if (accountExists) setAccountExists(false);
  };

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setAccountExists(false);
    setLoading(true);
    try {
      const res = await fetch('/api/user-auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, next: nextPath || undefined }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.ok) {
        const msg = json.error || 'Could not create account.';
        setError(msg);
        if (res.status === 409 || json.code === 'ACCOUNT_EXISTS') {
          setAccountExists(true);
        }
        return;
      }

      toast.success(json.message || 'Verification code sent to your email.');
      router.push(json.redirectTo || `/verify?email=${encodeURIComponent(form.email.trim().toLowerCase())}`);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const signinHref = (() => {
    const params = new URLSearchParams();
    if (nextPath) params.set('next', nextPath);
    if (accountExists && form.email.trim()) params.set('identifier', form.email.trim());
    const qs = params.toString();
    return `/user-auth/signin${qs ? `?${qs}` : ''}`;
  })();

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? (
        <div className="panel-alert-error flex flex-wrap items-center justify-between gap-2">
          <span>{error}</span>
          {accountExists ? (
            <Link href={signinHref} className="font-medium text-[var(--primary)] hover:underline whitespace-nowrap">
              Sign in
            </Link>
          ) : null}
        </div>
      ) : null}

      <div>
        <label htmlFor="signup-name" className="panel-label">
          Full name
        </label>
        <input
          id="signup-name"
          type="text"
          required
          autoComplete="name"
          value={form.full_name}
          onChange={(e) => update('full_name', e.target.value)}
          placeholder="Your full name"
          className="input-style min-w-0"
        />
      </div>

      <div>
        <label htmlFor="signup-email" className="panel-label">
          Email
        </label>
        <input
          id="signup-email"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={(e) => update('email', e.target.value)}
          placeholder="you@example.com"
          className="input-style min-w-0"
        />
      </div>

      <div>
        <label htmlFor="signup-phone" className="panel-label">
          Phone number
        </label>
        <input
          id="signup-phone"
          type="tel"
          required
          autoComplete="tel"
          value={form.phone}
          onChange={(e) => update('phone', e.target.value)}
          placeholder="01XXXXXXXXX"
          className="input-style min-w-0"
        />
      </div>

      <div>
        <label htmlFor="signup-password" className="panel-label">
          Password
        </label>
        <div className="relative">
          <input
            id="signup-password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={8}
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => update('password', e.target.value)}
            placeholder="Minimum 8 characters"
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

      <button
        type="submit"
        disabled={loading}
        className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60"
      >
        {loading ? 'Creating account...' : 'Create account'}
      </button>

      <p className="text-xs text-center text-[var(--fg-muted)] pt-1">
        Already have an account?{' '}
        <Link href={signinHref} className="text-[var(--primary)] hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export default function UserSignupForm() {
  return (
    <Suspense fallback={<div className="py-6 flex justify-center"><span className="loader loader-sm" /></div>}>
      <SignupInner />
    </Suspense>
  );
}
