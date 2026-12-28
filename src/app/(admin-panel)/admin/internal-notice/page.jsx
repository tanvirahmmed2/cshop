'use client';

import { useCallback, useEffect, useState } from 'react';

export default function AdminInternalNoticePage() {
  const [rows, setRows] = useState([]);
  const [branches, setBranches] = useState([]);
  const [form, setForm] = useState({ title: '', content: '', target_audience: 'all', target_branch_id: '', priority: 'normal', is_pinned: false });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/internal-notice');
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) { setRows(json.data || []); setBranches(json.meta?.branches || []); }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch('/api/admin/internal-notice', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...form, target_branch_id: form.target_branch_id || null }),
    });
    if (res.ok) { setForm({ title: '', content: '', target_audience: 'all', target_branch_id: '', priority: 'normal', is_pinned: false }); load(); }
  }

  return (
    <div className="space-y-5 w-full">
      <h1 className="text-2xl font-semibold text-[var(--fg)]">Internal Notices</h1>
      <form onSubmit={onSubmit} className="magic-card p-5 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input required placeholder="Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="input-style min-w-0 md:col-span-2" />
          <select value={form.target_audience} onChange={(e) => setForm({ ...form, target_audience: e.target.value })} className="input-style min-w-0">
            <option value="all">All Teams</option>
            <option value="admin">Admins</option>
            <option value="manager">Managers</option>
            <option value="staff">Staff</option>
            <option value="managers_and_staff">Managers & Staff</option>
          </select>
          <select value={form.target_branch_id} onChange={(e) => setForm({ ...form, target_branch_id: e.target.value })} className="input-style min-w-0">
            <option value="">All Branches</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <textarea required rows={3} placeholder="Notice content *" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} className="input-style min-w-0" />
        <button type="submit" className="magic-btn-primary cursor-pointer">Post Internal Notice</button>
      </form>
      <div className="space-y-2">
        {loading ? <span className="loader loader-sm" /> : rows.map((n) => (
          <div key={n.id} className="magic-card p-4 flex justify-between gap-4">
            <div><span className="magic-pill magic-pill-secondary mr-2">{n.target_audience}</span><span className="magic-pill">{n.priority}</span><h3 className="font-semibold mt-1">{n.title}</h3><p className="text-sm text-[var(--fg-muted)]">{n.content}</p></div>
            <button type="button" onClick={async () => { await fetch(`/api/admin/internal-notice?id=${n.id}`, { method: 'DELETE' }); load(); }} className="text-xs text-rose-700 cursor-pointer shrink-0">Delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}
