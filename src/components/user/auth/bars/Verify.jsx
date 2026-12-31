'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { BiCheckCircle, BiEnvelope, BiMobileAlt } from 'react-icons/bi';
import { toast } from '@/components/ui/Toaster';

const CODE_LENGTH = 6;

function VerifyInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const initialEmail = sp.get('email') || '';
  const initialChannel = sp.get('channel') === 'sms' ? 'sms' : 'email';
  const initialPhone = sp.get('phone') || '';
  const nextPath = sp.get('next') || '';

  const [email, setEmail] = useState(initialEmail);
  const [channel, setChannel] = useState(initialChannel);
  const [maskedPhone, setMaskedPhone] = useState(initialPhone);
  const [digits, setDigits] = useState(Array(CODE_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(initialEmail ? 60 : 0);
  const [error, setError] = useState('');
  const [verified, setVerified] = useState(false);

  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const code = digits.join('');

  function handleDigitChange(index, value) {
    const cleaned = value.replace(/\D/g, '');
    if (error) setError('');

    if (cleaned.length > 1) {
      const nextDigits = [...digits];
      for (let i = 0; i < CODE_LENGTH; i += 1) {
        nextDigits[i] = cleaned[i] || '';
      }
      setDigits(nextDigits);
      const focusIdx = Math.min(cleaned.length, CODE_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = cleaned;
    setDigits(nextDigits);

    if (cleaned && index < CODE_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index, e) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    if (code.length !== CODE_LENGTH) {
      setError('Enter the 6-digit verification code.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/user-auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code,
          next: nextPath || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.ok) {
        setError(json.error || 'Verification failed.');
        return;
      }

      if (json.alreadyVerified) {
        toast.info(json.message || 'Account already verified. Please sign in.');
        router.push('/user-auth/signin');
        return;
      }

      setVerified(true);
      toast.success('Account verified.');
      router.push(json.redirectTo || `/user/${json.data?.id || ''}`);
      router.refresh();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    if (cooldown > 0 || resending) return;

    setResending(true);
    setError('');
    try {
      const res = await fetch('/api/user-auth/verify', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const json = await res.json().catch(() => ({}));

      if (!res.ok || !json.ok) {
        if (json.retryAfterSeconds) setCooldown(Number(json.retryAfterSeconds));
        setError(json.error || 'Could not resend code.');
        return;
      }

      if (json.alreadyVerified) {
        toast.info(json.message || 'Account already verified. Please sign in.');
        router.push('/user-auth/signin');
        return;
      }

      if (json.channel === 'sms' || json.channel === 'email') {
        setChannel(json.channel);
      }
      if (json.phone) setMaskedPhone(json.phone);
      setDigits(Array(CODE_LENGTH).fill(''));
      setCooldown(60);
      toast.success(json.message || (channel === 'sms' ? 'New code sent via SMS.' : 'New code sent to your email.'));
      inputRefs.current[0]?.focus();
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setResending(false);
    }
  }

  if (verified) {
    return (
      <div className="py-4 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[var(--secondary-border)] bg-[var(--secondary-soft)] text-[var(--secondary)]">
          <BiCheckCircle className="text-2xl" />
        </div>
        <p className="text-sm text-[var(--fg)] font-medium">Account verified</p>
        <p className="text-xs text-[var(--fg-muted)]">Redirecting you now...</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-md border border-[var(--border)] px-3 py-2.5 text-xs text-[var(--fg-muted)]">
        {channel === 'sms' ? (
          <>
            <BiMobileAlt className="text-base text-[var(--primary)] shrink-0 mt-0.5" />
            <span>
              Enter the 6-digit verification code sent via SMS to{' '}
              <span className="font-medium text-[var(--fg)] font-mono">{maskedPhone || 'your phone'}</span>.
            </span>
          </>
        ) : (
          <>
            <BiEnvelope className="text-base text-[var(--primary)] shrink-0 mt-0.5" />
            <span>
              Enter the 6-digit verification code sent to{' '}
              <span className="font-medium text-[var(--fg)]">{email || 'your email'}</span>.
            </span>
          </>
        )}
      </div>

      {error ? <div className="panel-alert-error">{error}</div> : null}

      <div>
        <label htmlFor="verify-email" className="panel-label">
          Email
        </label>
        <input
          id="verify-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="input-style min-w-0"
        />
      </div>

      <div>
        <label className="panel-label">Verification code</label>
        <div className="grid grid-cols-6 gap-2">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={CODE_LENGTH}
              value={digit}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              aria-label={`Digit ${index + 1}`}
              className="h-11 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] text-center font-mono text-base text-[var(--fg)] outline-none transition-colors focus:border-[var(--primary)]"
            />
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={loading || code.length !== CODE_LENGTH}
        className="magic-btn-primary w-full py-2.5 cursor-pointer disabled:opacity-60"
      >
        {loading ? 'Verifying...' : 'Verify & continue'}
      </button>

      <div className="flex items-center justify-between text-xs text-[var(--fg-muted)] pt-1">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="text-[var(--primary)] hover:underline disabled:text-[var(--fg-subtle)] disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
        >
          {resending
            ? 'Sending...'
            : cooldown > 0
              ? `Resend in ${cooldown}s`
              : 'Resend code'}
        </button>

        <Link href="/user-auth/signin" className="hover:text-[var(--primary)]">
          Back to sign in
        </Link>
      </div>
    </form>
  );
}

export default function UserVerifyForm() {
  return (
    <Suspense fallback={<div className="py-6 flex justify-center"><span className="loader loader-sm" /></div>}>
      <VerifyInner />
    </Suspense>
  );
}
