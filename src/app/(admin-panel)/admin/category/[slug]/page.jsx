'use client';
import { Suspense, use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';
function CategoryDetailInner({ params }) {
    const { slug } = use(params);
    const router = useRouter();
    const [cat, setCat] = useState(null);
    const [form, setForm] = useState({ name: '', description: '', sort_order: 0, is_featured: false, is_active: true, meta_title: '', meta_description: '' });
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const load = useCallback(async () => {
        const res = await fetch(`/api/admin/category/${slug}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Category not found.');
            return;
        }
        setCat(json.data);
        setForm({
            name: json.data.name || '', description: json.data.description || '',
            sort_order: json.data.sort_order ?? 0, is_featured: Boolean(json.data.is_featured),
            is_active: Boolean(json.data.is_active), meta_title: json.data.meta_title || '',
            meta_description: json.data.meta_description || '',
        });
    }, [slug]);
    useEffect(() => { load(); }, [load]);
    async function onSave(e) {
        e.preventDefault();
        setSaving(true);
        setNotice('');
        setError('');
        try {
            const res = await fetch(`/api/admin/category/${slug}`, {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                const msg = json.error || 'Update failed.';
                setError(msg);
                toast.error(msg);
                return;
            }
            setNotice('Category updated.');
            toast.success('Category updated.');
            if (json.data?.slug && json.data.slug !== slug)
                router.replace(`/admin/category/${json.data.slug}`);
            else
                load();
        }
        finally {
            setSaving(false);
        }
    }
    async function onUpload(e) {
        const file = e.target.files?.[0];
        if (!file)
            return;
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch(`/api/admin/category/${slug}/image`, { method: 'POST', body: fd });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            const msg = json.error || 'Image upload failed.';
            setError(msg);
            toast.error(msg);
            return;
        }
        setNotice('Image uploaded.');
        toast.success('Image uploaded.');
        load();
    }
    async function onDelete() {
        const res = await fetch(`/api/admin/category/${slug}`, { method: 'DELETE' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
            setError(json.error || 'Delete failed.');
            return;
        }
        router.push('/admin/category');
    }
    if (error && !cat)
        return <div className="rounded-md border border-[var(--border)] px-4 py-3 text-sm text-rose-800 dark:text-rose-200">{error}</div>;
    if (!cat)
        return <div className="py-10 text-center"><span className="loader loader-sm"/></div>;
    return (<div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="panel-title">{cat.name}</h1><p className="text-sm text-[var(--fg-muted)]">Slug: {cat.slug}</p></div>
        <div className="flex gap-2"><Link href="/admin/category" className="magic-btn-secondary">Back</Link><button type="button" onClick={onDelete} className="magic-btn-secondary text-rose-600 cursor-pointer">Delete</button></div>
      </div>
      {notice ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-emerald-800 dark:text-emerald-200">{notice}</div> : null}
      {error ? <div className="rounded-md border border-[var(--border)] px-4 py-2 text-sm text-rose-800 dark:text-rose-200">{error}</div> : null}

      <div className="magic-card p-6 space-y-3">
        <p className="text-xs font-medium text-[var(--fg-muted)]">Category Image</p>
        {cat.image_url ? <img src={cat.image_url} alt={cat.name} className="h-28 w-28 rounded-lg object-cover border border-[var(--border)]"/> : null}
        <input type="file" accept="image/*" onChange={onUpload} className="text-sm"/>
      </div>

      <form onSubmit={onSave} className="magic-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className="panel-label">Name</label><input className="input-style min-w-0" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required/></div>
          <div><label className="panel-label">Sort Order</label><input type="number" className="input-style min-w-0" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })}/></div>
          <div className="md:col-span-2"><label className="panel-label">Description</label><RichTextEditor value={form.description} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write category description..." minHeight={100}/></div>
          <div><label className="panel-label">Meta Title</label><input className="input-style min-w-0" value={form.meta_title} onChange={(e) => setForm({ ...form, meta_title: e.target.value })}/></div>
          <div><label className="panel-label">Meta Description</label><input className="input-style min-w-0" value={form.meta_description} onChange={(e) => setForm({ ...form, meta_description: e.target.value })}/></div>
        </div>
        <div className="flex gap-6 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}/> Featured</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })}/> Active</label>
        </div>
        <button type="submit" disabled={saving} className="magic-btn-primary cursor-pointer">{saving ? 'Saving...' : 'Save Changes'}</button>
      </form>
    </div>);
}
export default function CategoryDetailPage({ params }) {
    return <Suspense fallback={<div className="py-10 text-center"><span className="loader loader-sm"/></div>}><CategoryDetailInner params={params}/></Suspense>;
}
