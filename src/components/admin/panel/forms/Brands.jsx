'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import RichTextEditor from '@/components/ui/RichTextEditor';
import { toast } from '@/components/ui/Toaster';
export default function BrandsForm() {
    const router = useRouter();
    const [form, setForm] = useState({});
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    async function onSubmit(e) {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const payload = { ...form };
            const res = await fetch('/api/admin/brands', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok) {
                const msg = json.error || 'Could not save record.';
                setError(msg);
                toast.error(msg);
                return;
            }
            toast.success('Brand created.');
            router.push('/admin/brands');
            router.refresh();
        }
        catch {
            setError('Network error.');
        }
        finally {
            setSaving(false);
        }
    }
    return (<form onSubmit={onSubmit} className="space-y-4">
      {error ? <div className="rounded-md border border-[var(--border)] px-3 py-2 text-sm text-rose-700 dark:text-rose-300">{error}</div> : null}
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Brand Name</label><input type="text" required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Description</label><RichTextEditor value={form.description || ''} onChange={(html) => setForm({ ...form, description: html })} placeholder="Write brand description..." minHeight={100}/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Logo URL</label><input type="text" value={form.logo_url || ''} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} className="input-style"/></div>
      <div className="space-y-1"><label className="text-xs font-medium text-[var(--fg-muted)]">Website URL</label><input type="text" value={form.website_url || ''} onChange={(e) => setForm({ ...form, website_url: e.target.value })} className="input-style"/></div>
      <button type="submit" disabled={saving} className="magic-btn-primary px-6 py-2.5 cursor-pointer disabled:opacity-60">
        {saving ? 'Saving...' : 'Save'}
      </button>
    </form>);
}
