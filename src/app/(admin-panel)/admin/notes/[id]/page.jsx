'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function NoteDetailInner({ params }) {
    const { id } = use(params);
    const router = useRouter();
    const [note, setNote] = useState(null);
    const [form, setForm] = useState({ title: '', content: '', color: '#ffffff', is_pinned: false });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/notes/${id}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Note not found.');
            return;
        }
        setNote(json.data);
        setForm({ title: json.data.title || '', content: json.data.content || '', color: json.data.color || '#ffffff', is_pinned: Boolean(json.data.is_pinned) });
    }, [id]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/notes/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Update failed.');
            return;
        }
        setNotice('Private note updated.');
        load();
    }
    async function onDelete() {
        await fetch(`/api/admin/notes/${id}`, { method: 'DELETE' });
        router.push('/admin/notes');
    }
    if (error && !note)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!note)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Private Note</h1>
        <div className="flex gap-2"><Link href="/admin/notes" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div><label className="block text-xs font-medium mb-1">Title</label><input className="input-style min-w-0" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required/></div>
        <div><label className="block text-xs font-medium mb-1">Content</label><textarea rows={8} className="input-style min-w-0" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required/></div>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })}/> Pinned</label>
        <div><button type="submit" className="magic-btn-primary cursor-pointer">Save Note</button></div>
      </form>
    </div>);
}
export default function AdminNoteDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><NoteDetailInner params={params}/></Suspense>;
}
