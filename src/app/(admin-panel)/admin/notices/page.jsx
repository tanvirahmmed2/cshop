'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

export default function AdminNoticesPage() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({ title: '', content: '', notice_type: 'general', is_pinned: false, is_published: true });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/notices');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setRows(json.data || []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/notices', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (res.ok) { setForm({ title: '', content: '', notice_type: 'general', is_pinned: false, is_published: true }); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--fg)]">Public Notices</h1>
          <p className="text-sm text-[var(--fg-muted)]">Published notices also appear live on the storefront at <code>/notices</code>.</p>
        </div>
        <Link href="/notices" className="magic-btn-secondary">View /notices</Link>
      </div>
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Notice Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0 md:col-span-2" />
          <select value={form.notice_type} onChange={(e) => setForm({ ...form, notice_type: e.target.value })} className="input-style min-w-0">
            <option value="general">general</option>
            <option value="announcement">announcement</option>
            <option value="offer">offer</option>
            <option value="maintenance">maintenance</option>
            <option value="holiday">holiday</option>
            <option value="policy">policy</option>
          </select>
        </div>
        <textarea required rows={3} placeholder="Notice Content *" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input-style min-w-0" />
        <div className="flex items-center justify-between">
          <div className="flex gap-4 text-sm text-[var(--fg-muted)]">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.target.checked })} />Pin to top</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />Published</label>
          </div>
          <button type="submit" className="magic-btn-primary cursor-pointer">Publish Notice</button>
        </div>
      </form>
      <div className="space-y-2">
        {loading ? <span className="loader loader-sm" /> : rows.map((n) => (
          <div key={n.id} className="magic-card p-4 flex justify-between gap-4">
            <div><span className={`magic-pill mr-2 ${n.is_pinned ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>{n.notice_type}</span><h3 className="font-semibold mt-1">{n.title}</h3><p className="text-sm text-[var(--fg-muted)] whitespace-pre-line">{n.content}</p></div>
            <button type="button" onClick={async () => { await fetch(`/api/admin/notices?id=${n.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer shrink-0">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
