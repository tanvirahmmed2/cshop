'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function NoticeDetailInner({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [item, setItem] = useState(null);
    const [form, setForm] = useState({ title: '', content: '', notice_type: 'general', is_pinned: false, is_published: true });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/notices/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Notice not found.');
            return;
        }
        setItem(json.data);
        setForm({ title: json.data.title || '', content: json.data.content || '', notice_type: json.data.notice_type || 'general', is_pinned: Boolean(json.data.is_pinned), is_published: Boolean(json.data.is_published) });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/notices/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('Notice updated.');
        load();
    }
    async function onDelete() {
        await fetch(`/api/admin/notices/${id}`, { method: 'DELETE' });
        router.push('/admin/notices');
    }
    if (error && !item)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Edit Notice</h1>
        <div className="flex gap-2"><Link href="/admin/notices" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div><label className="block text-xs font-medium mb-1">Title</label><input className="input-style min-w-0" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required/></div>
        <div><label className="block text-xs font-medium mb-1">Type</label><select className="input-style min-w-0" value={form.notice_type} onChange={(e) => setForm({ ...form, notice_type: e.target.value })}><option value="general">general</option><option value="announcement">announcement</option><option value="offer">offer</option><option value="maintenance">maintenance</option><option value="holiday">holiday</option><option value="policy">policy</option></select></div>
        <div><label className="block text-xs font-medium mb-1">Content</label><textarea rows={6} className="input-style min-w-0" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required/></div>
        <div className="flex gap-6 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}/> Pinned</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })}/> Published</label>
        </div>
        <button type="submit" className="magic-btn-primary cursor-pointer">Save Changes</button>
      </form>
    </div>);
}
export default function NoticeDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><NoticeDetailInner params={params}/></Suspense>;
}
