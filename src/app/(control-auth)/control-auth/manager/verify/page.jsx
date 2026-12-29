'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function VerifyInner() {
  const sp = useSearchParams();
  const token = sp.get('token') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState(token ? 'Verifying your link...' : 'Missing verification token.');

  useEffect(() => {
    if (!token) return;
    fetch(`/api/manager-auth/verify/${encodeURIComponent(token)}`)
      .then((r) => r.json().then((j) => ({ ok: r.ok && j.ok, j })))
      .then(({ ok, j }) => {
        setStatus(ok ? 'success' : 'error');
        setMessage(ok ? j.data?.message || 'Verified.' : j.error || 'Verification failed.');
      })
      .catch(() => {
        setStatus('error');
        setMessage('Network error.');
      });
  }, [token]);

  return (
    <>
      {status === 'verifying' ? <div className="flex justify-center"><span className="loader loader-sm" /></div> : null}
      <p className={`text-sm ${status === 'success' ? 'text-emerald-700' : 'text-[var(--fg-muted)]'}`}>{message}</p>
    </>
  );
}

export default function ManagerVerifyPage() {
  return (
    <div className="magic-card w-full max-w-md p-6 sm:p-8 text-center space-y-4">
      <h1 className="text-xl font-semibold">Manager Verification</h1>
      <Suspense fallback={<div className="flex justify-center"><span className="loader loader-sm" /></div>}>
        <VerifyInner />
      </Suspense>
      <Link href="/control-auth/manager/signin" className="magic-btn-primary inline-flex">Go to Sign In</Link>
    </div>
  );
}
