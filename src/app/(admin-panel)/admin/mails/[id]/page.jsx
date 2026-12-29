'use client';
import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function MailDetailInner({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [mail, setMail] = useState(null);
    const [error, setError] = useState('');
    useEffect(() => {
        fetch(`/api/admin/mails/${id}`).then((r) => r.json()).then((j) => {
            if (j?.ok)
                setMail(j.data);
            else
                setError(j?.error || 'Mail not found.');
        }).catch(() => setError('Failed to load mail.'));
    }, [id]);
    async function onDelete() {
        await fetch(`/api/admin/mails/${id}`, { method: 'DELETE' });
        router.push('/admin/mails');
    }
    if (error)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!mail)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{mail.subject}</h1>
          <p className="text-sm text-[var(--fg-muted)]">From: {mail.from_email} · Status: {mail.status} · {new Date(mail.created_at).toLocaleString()}</p>
        </div>
        <div className="flex gap-2"><Link href="/admin/mails" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      <div className="magic-card p-6 space-y-3 text-sm">
        <div><span className="text-xs text-[var(--fg-subtle)]">To: </span>{Array.isArray(mail.to_emails) ? mail.to_emails.join(', ') : String(mail.to_emails || '')}</div>
        <div className="pt-3 border-t border-[var(--border)] whitespace-pre-wrap">{mail.body_text || '—'}</div>
      </div>
    </div>);
}
export default function MailDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><MailDetailInner params={params}/></Suspense>;
}
