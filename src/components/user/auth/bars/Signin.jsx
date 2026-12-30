'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BiHide, BiShow } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';

function SigninInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '';
  const initialIdentifier = sp.get('identifier') || sp.get('email') || '';

  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/user-auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password, next: nextPath || undefined }),
      });
      const json = await res.json().catch(() => ({}));

      if (json.requiresVerification && json.redirectTo) {
        toast.info(json.error || 'Please verify your email to continue.');
        router.push(json.redirectTo);
        return;
      }

      if (!res.ok || !json.ok) {
        const msg = json.error || 'Sign in failed.';
        setError(msg);
        return;
      }

      toast.success('Signed in.');
      router.push(json.redirectTo || `/user/${json.data?.id || ''}`);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const signupHref = nextPath
    ? `/user-auth/signup?next=${encodeURIComponent(nextPath)}`
    : '/user-auth/signup';

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="panel-alert-error">{error}</div> : null}

      <div>
        <label htmlFor="signin-identifier" className="panel-label">
          Email or phone
        </label>
        <input
          id="signin-identifier"
          type="text"
          required
          autoComplete="username"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="you@example.com or 01XXXXXXXXX"
          className="input-style min-w-0"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label htmlFor="signin-password" className="text-xs font-medium text-[var(--fg-muted)]">
            Password
          </label>
          <Link
            href="/user-auth/recovery"
            className="text-xs text-[var(--fg-muted)] hover:text-[var(--primary)]"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="signin-password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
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
        {loading ? 'Signing in...' : 'Sign in'}
      </button>

      <p className="text-xs text-center text-[var(--fg-muted)] pt-1">
        Don&apos;t have an account?{' '}
        <Link href={signupHref} className="text-[var(--primary)] hover:underline">
          Create account
        </Link>
      </p>
    </form>
  );
}

export default function UserSigninForm() {
  return (
    <Suspense fallback={<div className="py-6 flex justify-center"><span className="loader loader-sm" /></div>}>
      <SigninInner />
    </Suspense>
  );
}
