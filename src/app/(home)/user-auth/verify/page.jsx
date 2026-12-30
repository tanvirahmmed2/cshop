'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

function VerifyLegacyInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const token = sp.get('token') || '';
  const email = sp.get('email') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'redirecting');
  const [message, setMessage] = useState(token ? 'Verifying your link...' : 'Redirecting...');

  useEffect(() => {
    if (!token) {
      router.replace(`/verify${email ? `?email=${encodeURIComponent(email)}` : ''}`);
      return;
    }
    fetch(`/api/user-auth/verify/${encodeURIComponent(token)}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok && j.ok, j })))
      .then(({ ok, j }) => {
        setStatus(ok ? 'success' : 'error');
        setMessage(ok ? j.data?.message || 'Verified.' : j.error || 'Verification failed.');
      })
      .catch(() => {
        setStatus('error');
        setMessage('Network error.');
      });
  }, [token, email, router]);

  return (
    <>
      {status === 'verifying' || status === 'redirecting' ? (
        <div className="flex justify-center"><span className="loader loader-sm" /></div>
      ) : null}
      <p className={`text-sm ${status === 'success' ? 'text-[var(--secondary)]' : 'text-[var(--fg-muted)]'}`}>
        {message}
      </p>
    </>
  );
}

export default function UserVerifyPage() {
  return (
    <div className="w-full flex-1 min-h-[70vh] flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-lg border border-[var(--border)] bg-[var(--bg)] p-6 sm:p-7 text-center space-y-4">
        <h1 className="text-xl font-medium text-[var(--fg)]">Verify your account</h1>
        <Suspense fallback={<div className="flex justify-center"><span className="loader loader-sm" /></div>}>
          <VerifyLegacyInner />
        </Suspense>
        <Link href="/user-auth/signin" className="magic-btn-primary w-full">
          Sign in
        </Link>
      </div>
    </div>
  );
}
