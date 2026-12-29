'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
function ManagerMailInner({ params }) {
    const { id } = use(params);
    const [mail, setMail] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/manager/mails/${id}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setMail(j.data);
            else
                setError(j?.error || 'Mail not found.');
        }).catch(() => setError('Failed to load mail.'));
    }, [id]);
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!mail)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold text-[var(--fg)]">{mail.subject}</h1><p className="text-sm text-[var(--fg-muted)]">From: {mail.from_email} · {new Date(mail.created_at).toLocaleString()}</p></div>
        <Link href="/manager/mails" className="magic-btn-secondary">Back</Link>
      </div>
      <div className="magic-card p-6 text-sm whitespace-pre-wrap">{mail.body_text || '—'}</div>
    </div>);
}
export default function ManagerMailDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ManagerMailInner params={params}/></Suspense>;
}
