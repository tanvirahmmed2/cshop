'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
function ApplicationDetailInner({ params }) {
    const { id } = use(params);
    const [item, setItem] = useState(null);
    const [status, setStatus] = useState('pending');
    const [reviewNote, setReviewNote] = useState('');
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/applications/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Application not found.');
            return;
        }
        setItem(json.data);
        setStatus(json.data.status || 'pending');
        setReviewNote(json.data.review_note || '');
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onUpdate(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/applications/${id}`, {
            method: 'PATCH', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status, review_note: reviewNote }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Failed to update.');
            return;
        }
        setNotice('Application updated.');
        load();
    }
    if (error && !item)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">{item.subject}</h1>
          <p className="text-sm text-[var(--fg-muted)]">{item.application_number} · {item.application_type} · {item.applicant_name}</p>
        </div>
        <Link href="/admin/applications" className="magic-btn-secondary">Back</Link>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      {error ? <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-2 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}

      <div className="magic-card p-6 space-y-3 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div><span className="text-xs text-[var(--fg-subtle)] block">Applicant</span><strong>{item.applicant_name}</strong> ({item.applicant_type})</div>
          <div><span className="text-xs text-[var(--fg-subtle)] block">Contact</span>{item.applicant_email || '—'} · {item.applicant_phone || '—'}</div>
          <div><span className="text-xs text-[var(--fg-subtle)] block">Branch</span>{item.branch_name || 'All'}</div>
        </div>
        <div className="pt-3 border-t border-[var(--border)] whitespace-pre-wrap">{item.description}</div>
      </div>

      <form onSubmit={onUpdate} className="magic-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Status</label>
            <select className="input-style min-w-0" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">pending</option><option value="under_review">under_review</option><option value="approved">approved</option><option value="rejected">rejected</option><option value="withdrawn">withdrawn</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium mb-1">Review Note</label>
            <input className="input-style min-w-0" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)}/>
          </div>
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Review</button>
      </form>
    </div>);
}
export default function ApplicationDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><ApplicationDetailInner params={params}/></Suspense>;
}
