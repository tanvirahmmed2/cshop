'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
function FaqDetailInner({ params }) {
    const { slug } = use(params);
    const router = useRouter();
    const [item, setItem] = useState(null);
    const [form, setForm] = useState({ category: 'general', question: '', answer: '', sort_order: 0, is_published: true });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/faqs/${slug}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'FAQ not found.');
            return;
        }
        setItem(json.data);
        setForm({ category: json.data.category || 'general', question: json.data.question || '', answer: json.data.answer || '', sort_order: json.data.sort_order ?? 0, is_published: Boolean(json.data.is_published) });
    }, [slug]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setNotice('');
        setError('');
        const res = await fetch(`/api/admin/faqs/${slug}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Failed.');
            return;
        }
        setNotice('FAQ updated.');
        load();
    }
    async function onDelete() {
        await fetch(`/api/admin/faqs/${slug}`, { method: 'DELETE' });
        router.push('/admin/faqs');
    }
    if (error && !item)
        return <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!item)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-[var(--fg)]">Edit FAQ</h1>
        <div className="flex gap-2"><Link href="/admin/faqs" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      {notice ? <div className="rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="block text-xs font-medium mb-1">Category</label><input className="input-style min-w-0" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}/></div>
          <div><label className="block text-xs font-medium mb-1">Sort Order</label><input type="number" className="input-style min-w-0" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}/></div>
        </div>
        <div><label className="block text-xs font-medium mb-1">Question</label><input className="input-style min-w-0" value={form.question} onChange={(e) => setForm({ ...form, question: e.target.value })} required/></div>
        <div><label className="block text-xs font-medium mb-1">Answer</label><textarea rows={5} className="input-style min-w-0" value={form.answer} onChange={(e) => setForm({ ...form, answer: e.target.value })} required/></div>
        <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })}/> Published</label>
        <div><button type="submit" className="magic-btn-primary cursor-pointer">Save Changes</button></div>
      </form>
    </div>);
}
export default function FaqDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><FaqDetailInner params={params}/></Suspense>;
}
